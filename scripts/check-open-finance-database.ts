import "dotenv/config";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { prisma } from "../src/lib/prisma";
import { dateOnlyKey, parseCalendarDate } from "../src/lib/date";
import { savePluggyConnection } from "../src/lib/open-finance/connections";
import { POST as pluggyWebhook } from "../src/app/api/open-finance/pluggy/route";
import { pluggyWebhookSecret, WEBHOOK_HEADER } from "../src/lib/open-finance/widget";
import { processReviewedTransaction } from "../src/lib/open-finance/process";
import { findExistingMatches, findManualLinkCandidates } from "../src/lib/open-finance/existing";
import { OpenFinanceError, type PluggyTransaction, type ProcessValues } from "../src/lib/open-finance/schema";
import { clearSourceMapping, saveSourceMapping } from "../src/lib/open-finance/mapping";

// Every fixture is isolated from real users and the entire transaction
// is rolled back, including on success. No bank connection is contacted.
const rollback = new Error("rollback-open-finance-checks");
async function main() {
  const savedSecret = process.env.PLUGGY_CLIENT_SECRET;
  process.env.PLUGGY_CLIENT_SECRET = "fixture-secret";
  try {
    const signature = pluggyWebhookSecret();
    assert.ok(signature);
    assert.equal((await pluggyWebhook(new Request("https://app.example.com", { method: "POST", body: "{}" }))).status, 401);
    const headers = { [WEBHOOK_HEADER]: signature, "Content-Type": "application/json" };
    assert.equal((await pluggyWebhook(new Request("https://app.example.com", { method: "POST", headers, body: "invalid-json" }))).status, 400);
    assert.equal((await pluggyWebhook(new Request("https://app.example.com", { method: "POST", headers, body: JSON.stringify({ event: "item/created", itemId: "invalid" }) }))).status, 400);
    assert.equal((await pluggyWebhook(new Request("https://app.example.com", { method: "POST", headers, body: JSON.stringify({ event: "transactions/created" }) }))).status, 204);
  } finally {
    if (savedSecret === undefined) delete process.env.PLUGGY_CLIENT_SECRET; else process.env.PLUGGY_CLIENT_SECRET = savedSecret;
  }
  try {
    await prisma.$transaction(async (tx) => {
      const userId = `open-finance-check-${randomUUID()}`;
      await tx.user.create({ data: { id: userId } });
      const account = await tx.account.create({ data: { userId, name: "Open Finance fixture", type: "CHECKING" } });
      const connection = await tx.openFinanceConnection.create({ data: { userId, itemId: randomUUID(), label: "fixture" } });
      const source = await tx.openFinanceSource.create({ data: {
        connectionId: connection.id, externalAccountId: randomUUID(), name: "fixture", type: "BANK", currency: "BRL", accountId: account.id, importFromDate: parseCalendarDate("2026-10-01"),
      } });
      const sharedDestinationSource = await tx.openFinanceSource.create({ data: {
        connectionId: connection.id, externalAccountId: randomUUID(), name: "Other bank", type: "BANK", currency: "BRL", accountId: account.id, importFromDate: parseCalendarDate("2026-10-01"),
      } });
      const mappingInput = { sourceId: source.id, accountId: account.id, cardId: "", fromDate: "2026-10-01" };
      const previousAccount = await tx.account.create({ data: { userId, name: "Previous wrong destination", type: "CHECKING" } });
      await tx.openFinanceSource.update({ where: { id: source.id }, data: { accountId: previousAccount.id } });
      await assert.rejects(clearSourceMapping(tx, "not-the-owner", sharedDestinationSource.id));
      await assert.rejects(saveSourceMapping(tx, "not-the-owner", mappingInput));
      await saveSourceMapping(tx, userId, mappingInput);
      assert.equal((await tx.openFinanceSource.findUniqueOrThrow({ where: { id: sharedDestinationSource.id } })).accountId, account.id);
      assert.equal((await tx.openFinanceSource.findUniqueOrThrow({ where: { id: source.id } })).accountId, account.id);
      assert.equal(await tx.transaction.count({ where: { userId } }), 0);
      await tx.openFinanceImport.create({ data: { sourceId: sharedDestinationSource.id, externalKey: "bank:processed-other-source" } });
      await saveSourceMapping(tx, userId, { ...mappingInput, sourceId: sharedDestinationSource.id, accountId: previousAccount.id });
      await clearSourceMapping(tx, userId, sharedDestinationSource.id);
      assert.equal((await tx.openFinanceSource.findUniqueOrThrow({ where: { id: sharedDestinationSource.id } })).accountId, null);
      assert.equal(await tx.openFinanceImport.count({ where: { sourceId: sharedDestinationSource.id } }), 1);
      await tx.openFinanceSource.delete({ where: { id: sharedDestinationSource.id } });
      const providerAccount = { id: source.externalAccountId, itemId: connection.itemId, name: "updated fixture", type: "BANK" as const, currencyCode: "BRL" };
      await savePluggyConnection(userId, connection.itemId, "automatic label", [providerAccount], true, tx);
      await savePluggyConnection(userId, connection.itemId, "automatic label", [providerAccount], true, tx);
      assert.equal(await tx.openFinanceSource.count({ where: { connectionId: connection.id } }), 1);
      assert.equal((await tx.openFinanceSource.findUnique({ where: { id: source.id } }))?.accountId, account.id);
      await tx.openFinanceConnection.update({ where: { id: connection.id }, data: { active: false } });
      await savePluggyConnection(userId, connection.itemId, "late callback", [providerAccount], false, tx);
      assert.equal((await tx.openFinanceConnection.findUnique({ where: { id: connection.id } }))?.active, false);
      await savePluggyConnection(userId, connection.itemId, "explicit reconnect", [providerAccount], true, tx);
      assert.equal((await tx.openFinanceConnection.findUnique({ where: { id: connection.id } }))?.active, true);
      await assert.rejects(savePluggyConnection("other-user", connection.itemId, "fixture", [providerAccount], true, tx));
      const date = parseCalendarDate("2026-10-28");
      const transaction = await tx.transaction.create({ data: { userId, accountId: account.id, description: "fixture", amount: "-19.99", date } });
      assert.equal(dateOnlyKey(transaction.date), "2026-10-28");
      assert.equal((await tx.transaction.findFirst({ where: { userId, accountId: account.id, amount: "-19.99", date } }))?.id, transaction.id);
      await tx.openFinanceImport.create({ data: { sourceId: source.id, externalKey: "bank:fixture", transactionId: transaction.id } });
      await saveSourceMapping(tx, userId, { ...mappingInput, accountId: previousAccount.id });
      await clearSourceMapping(tx, userId, source.id);
      assert.equal((await tx.transaction.findUniqueOrThrow({ where: { id: transaction.id } })).accountId, account.id);
      assert.equal((await tx.openFinanceImport.findUniqueOrThrow({ where: { sourceId_externalKey: { sourceId: source.id, externalKey: "bank:fixture" } } })).transactionId, transaction.id);
      await saveSourceMapping(tx, userId, mappingInput);
      const duplicate = await tx.openFinanceImport.createMany({ data: [{ sourceId: source.id, externalKey: "bank:fixture" }], skipDuplicates: true });
      assert.equal(duplicate.count, 0);
      assert.equal(await tx.openFinanceSource.findFirst({ where: { id: source.id, connection: { userId: "different-user" } } }), null);
      await tx.transaction.delete({ where: { id: transaction.id } });
      const receipt = await tx.openFinanceImport.findUnique({ where: { sourceId_externalKey: { sourceId: source.id, externalKey: "bank:fixture" } } });
      assert.ok(receipt);
      assert.equal(receipt.transactionId, null);
      const retained = await tx.transaction.create({ data: { userId, accountId: account.id, description: "retained fixture", amount: "1.01", date } });
      // A manual entry with the same date and amount is offered once; one
      // already linked to a receipt is never offered again.
      const manual = await tx.transaction.create({ data: { userId, accountId: account.id, description: "manual fixture", amount: "-7.50", date } });
      const offered = await findExistingMatches(userId, account.id, [
        { id: "row-a", date: "2026-10-28", amount: "-7.50" }, { id: "row-b", date: "2026-10-28", amount: "-7.50" },
        { id: "row-c", date: "2026-10-29", amount: "-7.50" }, { id: "row-d", date: "2026-10-28", amount: "1.01" }, { id: "row-e", date: "2026-10-28", amount: null },
      ], tx);
      assert.deepEqual([...offered.entries()], [["row-a", { id: manual.id, description: "manual fixture" }], ["row-d", { id: retained.id, description: "retained fixture" }]]);
      await tx.openFinanceImport.create({ data: { sourceId: source.id, externalKey: "bank:retained", transactionId: retained.id } });
      assert.equal((await findExistingMatches(userId, account.id, [{ id: "row-d", date: "2026-10-28", amount: "1.01" }], tx)).size, 0);
      assert.equal((await findExistingMatches("different-user", account.id, [{ id: "row-a", date: "2026-10-28", amount: "-7.50" }], tx)).size, 0);
      await tx.transaction.delete({ where: { id: manual.id } });
      const category = await tx.category.create({ data: { userId, name: "Review fixture", type: "EXPENSE" } });
      const selfPerson = await tx.person.create({ data: { userId, name: "Eu", isSelf: true } });
      const secondPerson = await tx.person.create({ data: { userId, name: "Mãe" } });
      const other = await tx.user.create({ data: { id: `${userId}-other` } });
      const foreignPerson = await tx.person.create({ data: { userId: other.id, name: "Private person" } });
      const privateCategory = await tx.category.create({ data: { userId: other.id, name: "Private fixture", type: "EXPENSE" } });
      const incomeCategory = await tx.category.create({ data: { userId, name: "Income fixture", type: "INCOME" } });
      const bankRow: PluggyTransaction = { id: randomUUID(), accountId: source.externalAccountId, providerId: "reviewed", description: "Bank original", date: "2026-10-28", amount: -19.99, currencyCode: "BRL", status: "POSTED" };
      const mapping = { accountId: account.id, cardId: null, fromDate: "2026-10-01" };
      const value: Extract<ProcessValues, { mode: "create" }> = {
        sourceId: source.id, transactionId: bankRow.id, mode: "create", existingTransactionId: "",
        expectedAmount: "-19.99", expectedDate: "2026-10-28", expectedDescription: "Bank original",
        expectedDestination: { accountId: account.id, cardId: "", fromDate: "2026-10-01" },
        edits: {
          description: "My edited purchase", date: "2026-10-30", amount: "25,10", type: "expense", categoryId: category.id,
          paymentMethod: "PIX", personId: selfPerson.id,
          splits: [
            { personId: selfPerson.id, amount: "15,10" },
            { personId: secondPerson.id, amount: "10,00" },
          ],
        },
      };
      const unchangedCount = await tx.transaction.count({ where: { userId } });
      await assert.rejects(processReviewedTransaction(tx, other.id, bankRow, mapping, value));
      await assert.rejects(processReviewedTransaction(tx, userId, { ...bankRow, description: "Bank changed it" }, mapping, value), (error) => error instanceof OpenFinanceError && error.code === "stale");
      for (const categoryId of [privateCategory.id, incomeCategory.id]) {
        await assert.rejects(processReviewedTransaction(tx, userId, bankRow, mapping, { ...value, edits: { ...value.edits, categoryId } }), (error) => error instanceof OpenFinanceError && error.code === "invalid");
      }
      await assert.rejects(processReviewedTransaction(tx, userId, bankRow, mapping, { ...value, edits: { ...value.edits, personId: foreignPerson.id, splits: [] } }), (error) => error instanceof OpenFinanceError && error.code === "invalid");
      await assert.rejects(processReviewedTransaction(tx, userId, bankRow, mapping, { ...value, edits: { ...value.edits, splits: [{ personId: selfPerson.id, amount: "10,00" }] } }), (error) => error instanceof OpenFinanceError && error.code === "invalid");
      await assert.rejects(processReviewedTransaction(tx, userId, bankRow, mapping, { ...value, edits: { ...value.edits, paymentMethod: "CREDIT_CARD" } }), (error) => error instanceof OpenFinanceError && error.code === "invalid");
      assert.equal(await tx.transaction.count({ where: { userId } }), unchangedCount);
      assert.equal(await tx.openFinanceImport.count({ where: { sourceId: source.id, externalKey: "bank:reviewed" } }), 0);
      await processReviewedTransaction(tx, userId, bankRow, mapping, value);
      const saved = await tx.transaction.findFirstOrThrow({ where: { userId, description: "My edited purchase" }, include: { splits: true } });
      assert.equal(saved.amount.toFixed(2), "-25.10");
      assert.equal(dateOnlyKey(saved.date), "2026-10-30");
      assert.equal(saved.categoryId, category.id);
      assert.equal(saved.paymentMethod, "PIX");
      assert.equal(saved.splits.length, 2);
      assert.equal(saved.splits.find((s) => s.personId === selfPerson.id)?.amount.toFixed(2), "-15.10");
      assert.equal(saved.splits.find((s) => s.personId === secondPerson.id)?.amount.toFixed(2), "-10.00");
      assert.equal(bankRow.description, "Bank original");
      const editedReceipt = await tx.openFinanceImport.findUniqueOrThrow({ where: { sourceId_externalKey: { sourceId: source.id, externalKey: "bank:reviewed" } } });
      assert.equal(editedReceipt.transactionId, saved.id);
      await processReviewedTransaction(tx, userId, bankRow, mapping, value);
      assert.equal(await tx.transaction.count({ where: { userId } }), unchangedCount + 1);
      const anotherRow = { ...bankRow, id: randomUUID(), providerId: "edited-duplicate" };
      await assert.rejects(processReviewedTransaction(tx, userId, anotherRow, mapping, { ...value, transactionId: anotherRow.id }), (error) => error instanceof OpenFinanceError && error.code === "duplicate");
      const originalDuplicate = { ...anotherRow, providerId: "original-duplicate", amount: -25.10, date: "2026-10-30" };
      await assert.rejects(processReviewedTransaction(tx, userId, originalDuplicate, mapping, {
        ...value, transactionId: originalDuplicate.id, expectedAmount: "-25.10", expectedDate: "2026-10-30", edits: { ...value.edits, amount: "30.00", date: "2026-10-31", splits: [] },
      }), (error) => error instanceof OpenFinanceError && error.code === "duplicate");
      await processReviewedTransaction(tx, userId, anotherRow, mapping, { ...value, transactionId: anotherRow.id, mode: "ignore" });
      assert.equal(await tx.transaction.count({ where: { userId } }), unchangedCount + 1);
      assert.equal((await tx.openFinanceImport.findUniqueOrThrow({ where: { sourceId_externalKey: { sourceId: source.id, externalKey: "bank:edited-duplicate" } } })).transactionId, null);
      const pendingRow = { ...bankRow, id: randomUUID(), providerId: "pending-row", amount: -7.25, date: "2026-10-29", status: "PENDING" as const };
      await processReviewedTransaction(tx, userId, pendingRow, mapping, {
        ...value, transactionId: pendingRow.id, expectedAmount: "-7.25", expectedDate: "2026-10-29",
        edits: { ...value.edits, description: "Pending fixture", amount: "7,25", date: "2026-10-29", splits: [] },
      });
      assert.equal((await tx.transaction.findFirstOrThrow({ where: { userId, description: "Pending fixture" } })).status, "PENDING");
      // Manual link: a transaction typed with another date and amount is
      // offered, linked as it is, and can't be linked a second time.
      const typed = await tx.transaction.create({ data: { userId, accountId: account.id, description: "Typed on purchase date", amount: "-19.00", date: parseCalendarDate("2026-10-27") } });
      const farAway = await tx.transaction.create({ data: { userId, accountId: account.id, description: "Far away fixture", amount: "-19.50", date: parseCalendarDate("2026-06-01") } });
      const matchValue = (row: PluggyTransaction, existingTransactionId: string, expectedAmount: string): ProcessValues => ({
        sourceId: source.id, transactionId: row.id, mode: "match", existingTransactionId, expectedAmount,
        expectedDate: row.date, expectedDescription: row.description, expectedDestination: value.expectedDestination,
      });
      const manualRow = { ...bankRow, id: randomUUID(), providerId: "manual-link", amount: -19.5 };
      const offeredByHand = await findManualLinkCandidates(userId, account.id, parseCalendarDate("2026-10-28"), "-19.50", tx);
      assert.ok(offeredByHand.some((entry) => entry.id === typed.id));
      assert.ok(!offeredByHand.some((entry) => entry.id === farAway.id));
      await assert.rejects(processReviewedTransaction(tx, userId, manualRow, mapping, matchValue(manualRow, farAway.id, "-19.50")), (error) => error instanceof OpenFinanceError && error.code === "linkUnavailable");
      await processReviewedTransaction(tx, userId, manualRow, mapping, matchValue(manualRow, typed.id, "-19.50"));
      assert.equal((await tx.openFinanceImport.findUniqueOrThrow({ where: { sourceId_externalKey: { sourceId: source.id, externalKey: "bank:manual-link" } } })).transactionId, typed.id);
      const keptAsTyped = await tx.transaction.findUniqueOrThrow({ where: { id: typed.id } });
      assert.equal(keptAsTyped.amount.toFixed(2), "-19.00");
      assert.equal(dateOnlyKey(keptAsTyped.date), "2026-10-27");
      const secondRow = { ...manualRow, id: randomUUID(), providerId: "manual-link-again" };
      await assert.rejects(processReviewedTransaction(tx, userId, secondRow, mapping, matchValue(secondRow, typed.id, "-19.50")), (error) => error instanceof OpenFinanceError && error.code === "linkUnavailable");
      assert.ok(!(await findManualLinkCandidates(userId, account.id, parseCalendarDate("2026-10-28"), "-19.50", tx)).some((entry) => entry.id === typed.id));
      const creditAccount = await tx.account.create({ data: { userId, name: "Credit review fixture", type: "CREDIT_CARD", creditCardDetails: { create: { limit: "1000", closingDay: 10, dueDay: 20 } } } });
      const card = await tx.card.create({ data: { accountId: creditAccount.id, name: "Review card" } });
      const creditSource = await tx.openFinanceSource.create({ data: {
        connectionId: connection.id, externalAccountId: randomUUID(), name: "Credit fixture", type: "CREDIT", currency: "BRL", accountId: creditAccount.id, cardId: card.id, importFromDate: parseCalendarDate("2026-10-01"),
      } });
      const creditRow = { ...bankRow, id: randomUUID(), accountId: creditSource.externalAccountId, providerId: "reviewed-card", amount: 19.99 };
      const creditMapping = { accountId: creditAccount.id, cardId: card.id, fromDate: "2026-10-01" };
      const creditValue = { ...value, sourceId: creditSource.id, transactionId: creditRow.id, edits: { ...value.edits, date: "2026-11-05", paymentMethod: "" as const }, expectedDestination: { accountId: creditAccount.id, cardId: card.id, fromDate: "2026-10-01" } };
      await processReviewedTransaction(tx, userId, creditRow, creditMapping, creditValue);
      const cardTransaction = await tx.transaction.findFirstOrThrow({ where: { userId, accountId: creditAccount.id }, include: { transactionInvoice: { include: { invoice: true } }, transactionCard: true } });
      assert.equal(dateOnlyKey(cardTransaction.date), "2026-11-05");
      assert.equal(dateOnlyKey(cardTransaction.transactionInvoice!.invoice.closingDate), "2026-11-10");
      assert.equal(cardTransaction.transactionCard!.cardId, card.id);
      const cardPayment = { ...creditRow, id: randomUUID(), providerId: "card-payment", operationType: "PAGAMENTO_FATURA", amount: -19.99 };
      await assert.rejects(processReviewedTransaction(tx, userId, cardPayment, creditMapping, { ...creditValue, transactionId: cardPayment.id, expectedAmount: "19.99" }),(error) => error instanceof OpenFinanceError && error.code === "payment");
      const foreignAccount = await tx.account.create({ data: { userId: other.id, name: "Private account", type: "CHECKING" } });
      await assert.rejects(saveSourceMapping(tx, userId, { ...mappingInput, accountId: foreignAccount.id }));
      await assert.rejects(saveSourceMapping(tx, userId, { ...mappingInput, accountId: creditAccount.id }));
      await saveSourceMapping(tx, userId, { ...mappingInput, accountId: previousAccount.id });
      const newDestination = { accountId: previousAccount.id, cardId: null, fromDate: "2026-10-01" };
      await assert.rejects(processReviewedTransaction(tx, userId, bankRow, newDestination, value), (error) => error instanceof OpenFinanceError && error.code === "mappingChanged");
      const futureValue = { ...value, expectedDestination: { accountId: previousAccount.id, cardId: "", fromDate: "2026-10-01" } };
      await processReviewedTransaction(tx, userId, bankRow, newDestination, futureValue);
      assert.equal(await tx.transaction.count({ where: { userId, accountId: previousAccount.id } }), 0);
      assert.equal((await tx.transaction.findUniqueOrThrow({ where: { id: saved.id } })).accountId, account.id);
      const futureRow = { ...bankRow, id: randomUUID(), providerId: "after-destination-change", amount: -7.77 };
      await processReviewedTransaction(tx, userId, futureRow, newDestination, {
        ...futureValue, transactionId: futureRow.id, expectedAmount: "-7.77", edits: { ...value.edits, amount: "7,77", description: "Imported to new destination", splits: [] },
      });
      assert.equal((await tx.transaction.findFirstOrThrow({ where: { userId, description: "Imported to new destination" } })).accountId, previousAccount.id);
      await tx.openFinanceConnection.delete({ where: { id: connection.id } });
      assert.ok(await tx.transaction.findUnique({ where: { id: retained.id } }));
      throw rollback;
    }, { timeout: 60000 });
  } catch (error) {
    if (error !== rollback) throw error;
  }
  console.log("Database checks passed and rolled back: shared/changeable destinations, retained history/receipts, stale destination protection, private account/category rejection, edited imports and invoice dates.");
}
void main().catch((error) => { console.error(error); process.exitCode = 1; }).finally(() => prisma.$disconnect());
