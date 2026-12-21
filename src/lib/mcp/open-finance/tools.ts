import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import {
  getOpenFinanceOverview,
  getOpenFinanceReview,
  getOpenFinanceTransactions,
  previewOpenFinanceInvoice,
  processOpenFinanceTransaction,
} from "@/app/[locale]/(app)/open-finance/actions";
import { todayCalendarDate } from "@/lib/date";
import { importMonths } from "@/lib/open-finance/months";
import { reviewEditsSchema } from "@/lib/open-finance/schema";
import { actionResult, dateSchema, json, monthSchema, toolError } from "../shared";

// The Open Finance screen (Meu Pluggy), owner-only: registered only when
// the token's user is OPEN_FINANCE_USER_ID (src/lib/mcp/server.ts), and
// every action checks the owner again (requireOpenFinanceOwner). Connecting
// a bank and choosing import destinations stay on the screen (the widget
// needs a browser); here the owner browses the bank rows and, after an
// explicit confirmation, links each one to a transaction already in
// fi-sync, imports it as a new transaction, or ignores it.

// Open Finance actions answer `{ error, data }`.
function dataResult(result: { error: string | null; data: unknown }) {
  return result.error ? toolError(result.error) : json(result.data);
}

export function registerOpenFinanceTools(server: McpServer) {
  server.registerTool(
    "get_open_finance_overview",
    {
      title: "Open Finance connections",
      description:
        "The owner's Meu Pluggy bank connections and their sources (bank accounts with type BANK, credit cards with type CREDIT), each with its import destination in fi-sync (accountId, cardId, fromDate) and the months that can be browsed. A source with no accountId or fromDate has no destination yet: the owner sets it on the Open Finance screen. Also returns the accounts, categories and people usable when importing.",
      annotations: { readOnlyHint: true },
    },
    async () => {
      const overview = await getOpenFinanceOverview();
      const today = todayCalendarDate();
      return json({
        ...overview,
        connections: overview.connections.map((connection) => ({
          ...connection,
          sources: connection.sources.map((source) => ({
            ...source,
            months: source.fromDate ? importMonths(source.fromDate, today, source.type) : [],
          })),
        })),
      });
    },
  );

  server.registerTool(
    "list_open_finance_transactions",
    {
      title: "Open Finance bank rows",
      description:
        "The bank rows of one source and month that were not linked, imported or ignored yet (the Open Finance screen's table), read live from the bank. `existing` is a transaction already in fi-sync with the same date and amount, the likely link. `amount` is signed like fi-sync (negative = expense) and null when the bank row can't be priced in BRL. `payment` rows are credit-card bill payments: they can be linked or ignored, never imported. When `next` is not null, call again with it as `cursor` for the rest of the month.",
      inputSchema: {
        sourceId: z.string().describe("A source id from get_open_finance_overview."),
        month: monthSchema.describe("One of the source's `months`."),
        cursor: z.string().optional().describe("The previous call's `next`."),
      },
      annotations: { readOnlyHint: true },
    },
    async ({ sourceId, month, cursor }) =>
      dataResult(await getOpenFinanceTransactions({ sourceId, month, cursor: cursor ?? null })),
  );

  server.registerTool(
    "get_open_finance_review",
    {
      title: "Review an Open Finance bank row",
      description:
        "Everything needed to decide one bank row, like the screen's review sheet: `matches` (fi-sync transactions with the same date and amount), `candidates` (unlinked transactions of the destination within `linkWindowDays` of the bank date, for a link by hand), the bank's description/date/amount, the destination (`destination`, `destinationSelection`) and, for cards, the invoice the purchase lands in. Show the row and the options to the user, then call process_open_finance_transaction with `amount`, `date`, `description` and `destinationSelection` from this result as `expected`.",
      inputSchema: {
        sourceId: z.string(),
        transactionId: z.string().describe("A bank row id from list_open_finance_transactions."),
      },
      annotations: { readOnlyHint: true },
    },
    async ({ sourceId, transactionId }) =>
      dataResult(await getOpenFinanceReview({ sourceId, transactionId })),
  );

  server.registerTool(
    "preview_open_finance_invoice",
    {
      title: "Invoice for an edited card purchase date",
      description:
        "For a credit-card source: the invoice (closing and due dates) a purchase on `date` lands in. Use it when the user changes the date of a card row before importing it. Read-only.",
      inputSchema: { sourceId: z.string(), date: dateSchema },
      annotations: { readOnlyHint: true },
    },
    async ({ sourceId, date }) => dataResult(await previewOpenFinanceInvoice({ sourceId, date })),
  );

  server.registerTool(
    "process_open_finance_transaction",
    {
      title: "Link, import or ignore an Open Finance bank row",
      description:
        "Decides one bank row, as on the screen's review sheet. mode 'match' links it to a transaction already in fi-sync (`existingTransactionId` from the review's `matches` or `candidates`) without creating anything; mode 'create' imports it as a new transaction with `edits` (start from the bank's values; the user may change description, date, amount, type, category, payment method and split); mode 'ignore' marks it as handled without a transaction. Always show the user exactly what will happen and get an explicit yes for each row before calling. `expected` must be copied from get_open_finance_review: if the bank row or its destination changed since, the call fails and the row must be reviewed again. A 'create' that looks like a duplicate fails unless `allowDuplicate` is true, which needs the user's confirmation too.",
      inputSchema: {
        sourceId: z.string(),
        transactionId: z.string(),
        mode: z.enum(["match", "create", "ignore"]),
        expected: z
          .object({
            amount: z.string().describe("The review's `amount`, e.g. '-49.42'."),
            date: dateSchema.describe("The review's `date`."),
            description: z.string().describe("The review's `description`."),
            accountId: z.string().describe("destinationSelection.accountId."),
            cardId: z.string().describe("destinationSelection.cardId ('' for none)."),
            fromDate: dateSchema.describe("destinationSelection.fromDate."),
          })
          .describe("Values from get_open_finance_review, checked again when saving."),
        existingTransactionId: z
          .string()
          .optional()
          .describe("mode 'match': the fi-sync transaction to link."),
        edits: reviewEditsSchema
          .optional()
          .describe(
            "mode 'create': description, date (YYYY-MM-DD), amount (positive, e.g. '49.42'), type ('expense' or 'income'), categoryId ('' for none), paymentMethod (bank accounts only: CASH, DEBIT_CARD, BANK_TRANSFER, PIX, BOLETO, OTHER, or ''; leave '' for cards), personId (whose the whole amount is: the review's defaultPersonId, the user, unless the user says otherwise) or splits instead ([{ personId, amount }] with positive amounts adding up to amount).",
          ),
        allowDuplicate: z.boolean().optional(),
      },
      annotations: { destructiveHint: false },
    },
    async ({ sourceId, transactionId, mode, expected, existingTransactionId, edits, allowDuplicate }) => {
      if (mode === "match" && !existingTransactionId) {
        return toolError("mode 'match' needs existingTransactionId.");
      }
      if (mode === "create" && !edits) return toolError("mode 'create' needs edits.");
      return actionResult(
        await processOpenFinanceTransaction({
          sourceId,
          transactionId,
          mode,
          expectedAmount: expected.amount,
          expectedDate: expected.date,
          expectedDescription: expected.description,
          expectedDestination: {
            accountId: expected.accountId,
            cardId: expected.cardId,
            fromDate: expected.fromDate,
          },
          existingTransactionId: mode === "match" ? existingTransactionId : "",
          ...(mode === "create" ? { edits } : {}),
          ...(allowDuplicate ? { allowDuplicate } : {}),
        }),
      );
    },
  );
}
