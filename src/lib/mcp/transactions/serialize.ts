import { dateOnlyKey } from "@/lib/date";
import { resolveSpecialTransactionKind } from "@/app/[locale]/(app)/transactions/_lib/special-transaction";
import type {
  TransactionFormOptions,
  TransactionRow,
} from "@/app/[locale]/(app)/transactions/_types/types";

// Compact, JSON-friendly views of the transactions screen's own data for
// MCP tool results. The screen's rows carry everything a React table
// needs (icons, colors, nested includes); an MCP client only needs the
// facts, and every extra field is tokens the model has to read. Dates go
// out as "YYYY-MM-DD" (dateOnlyKey — they're @db.Date columns), never as
// a UTC ISO instant that a client could misread as the previous day.

export function serializeTransaction(row: TransactionRow) {
  const special = resolveSpecialTransactionKind(row);
  return {
    id: row.id,
    date: dateOnlyKey(row.date),
    // For a card purchase this is its invoice's due date — the date the
    // screen groups and filters by. Same as `date` for everything else.
    effectiveDate: dateOnlyKey(row.effectiveDate),
    description: row.description,
    // Signed: positive = income, negative = expense.
    amount: row.amount,
    status: row.status,
    paymentMethod: row.paymentMethod,
    account: row.account,
    category: row.category ? { id: row.category.id, name: row.category.name } : null,
    card: row.transactionCard
      ? { id: row.transactionCard.card.id, name: row.transactionCard.card.name }
      : null,
    installment:
      row.installmentGroupId && row.installmentNumber
        ? { number: row.installmentNumber, count: row.installmentCount }
        : null,
    recurring: row.recurrenceId !== null,
    people: row.splits.map((split) => ({
      personId: split.personId,
      name: split.person.name,
      amount: split.amount,
    })),
    // Non-null rows belong to another screen (opening balance, invoice
    // payment, loan installment, investment movement) or are one leg of a
    // transfer — the update tool refuses them, same as the screen's edit
    // sheet does.
    specialKind: special?.kind ?? null,
  };
}

export function serializeFormOptions(options: TransactionFormOptions) {
  return {
    accounts: options.accounts.map((account) => ({
      id: account.id,
      name: account.name,
      type: account.type,
      status: account.status,
      isDefault: account.isDefault,
      cards: account.cards.map((card) => ({
        id: card.id,
        name: card.name,
        lastFourDigits: card.lastFourDigits,
        status: card.status,
      })),
    })),
    categories: options.categories.map((category) => ({
      id: category.id,
      name: category.name,
      type: category.type,
    })),
    people: options.people.map((person) => ({
      id: person.id,
      name: person.name,
      isSelf: person.isSelf,
    })),
    defaultPersonId: options.defaultPersonId,
    defaultDebitAccountId: options.defaultDebitAccountId,
    defaultCreditAccountId: options.defaultCreditAccountId,
  };
}

// Recursively turns Date values into "YYYY-MM-DD" for results that come
// straight from an action (invoice previews) rather than a row mapped
// above. Every date these actions return is a @db.Date column.
export function withDateOnlyKeys(value: unknown): unknown {
  if (value instanceof Date) return dateOnlyKey(value);
  if (Array.isArray(value)) return value.map(withDateOnlyKeys);
  if (value && typeof value === "object") {
    return Object.fromEntries(
      Object.entries(value).map(([key, entry]) => [key, withDateOnlyKeys(entry)]),
    );
  }
  return value;
}
