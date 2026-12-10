import { todayCalendarDate } from "@/lib/date";
import {
  emptyCreditBatchRow,
  type CreditBatchRowFormValues,
} from "../_schema/schema";
import type { AccountOption, CardOption, CategoryOption } from "../_types/types";
import { parseAmountLoose, resolveAmount } from "./batch-amounts";

// Credit-card batch row rules shared by both credit batch surfaces (the
// desktop/tablet CreditBatchTransactionTable and the mobile full-screen
// CreditBatchTransactionMobile), so validation, defaults and the
// dependent-field resets can't drift between them.

// A fresh row defaulting to today, `defaultPersonId`, and `defaultAccountId`
// — same reasoning as debit's own makeEmptyRow in batch-transaction-table.tsx.
export function makeEmptyCreditBatchRow(
  defaultPersonId: string | null,
  defaultAccountId: string | null,
): CreditBatchRowFormValues {
  return {
    ...emptyCreditBatchRow,
    date: todayCalendarDate(),
    personId: defaultPersonId ?? "",
    accountId: defaultAccountId ?? "",
  };
}

// Only categories matching the row's own type — same rule the
// single-transaction forms' pickers follow.
export function filterCategoriesForRowType(
  categories: CategoryOption[],
  type: CreditBatchRowFormValues["type"],
): CategoryOption[] {
  const categoryType = type === "income" ? "INCOME" : "EXPENSE";
  return categories.filter(
    (category) => category.type === categoryType || category.type === "LOAN",
  );
}

// Applies a patch to a row, dropping fields the patch invalidates:
// switching accounts drops a cardId from the old account, and switching
// type drops a category that no longer matches it.
export function applyCreditRowPatch(
  current: CreditBatchRowFormValues,
  patch: Partial<CreditBatchRowFormValues>,
  categories: CategoryOption[],
): CreditBatchRowFormValues {
  const next = { ...current, ...patch };
  if (patch.accountId !== undefined && patch.accountId !== current.accountId) {
    next.cardId = "";
  }
  if (patch.type !== undefined && patch.type !== current.type) {
    const nextCategoryType = patch.type === "income" ? "INCOME" : "EXPENSE";
    const category = categories.find((c) => c.id === current.categoryId);
    if (category && category.type !== nextCategoryType && category.type !== "LOAN") {
      next.categoryId = "";
    }
  }
  return next;
}

// Cards the holder picker offers: active ones plus whichever is already
// selected (so an inactive card on an existing row doesn't vanish).
export function activeCardsFor(
  account: AccountOption | undefined,
  cardId: string,
): CardOption[] {
  return (account?.cards ?? []).filter(
    (card) => card.status === "ACTIVE" || card.id === cardId,
  );
}

// The row's card if it belongs to `account`, otherwise the titular's
// (first) card — same "titular defaults in" rule as the single credit
// form's own effect.
export function resolveCreditCardId(
  account: AccountOption | undefined,
  cardId: string,
): string {
  if (!account) return "";
  if (cardId && account.cards.some((card) => card.id === cardId)) return cardId;
  return account.cards[0]?.id ?? "";
}

// The message key naming the first required field still missing, or
// null when the row carries everything createCreditTransactionsBatch
// requires.
export function missingCreditRowFieldKey(
  row: CreditBatchRowFormValues,
): string | null {
  if (!row.description.trim()) return "fields.description.label";
  if (resolveAmount(row.amount) === null) return "fields.amount.label";
  if (!row.date) return "fields.date.label";
  if (!row.accountId) return "fields.card.label";
  if (!row.cardId) return "fields.card.holderLabel";
  if (!row.categoryId) return "fields.category.label";
  if (!row.personId) return "fields.person.label";
  return null;
}

// Same splits-sum-matches-amount rule as the debit batch: the split
// amounts add up to the typed value (the whole purchase in "total"
// mode, one installment in "perInstallment" mode).
export function hasCreditSplitsMismatch(row: CreditBatchRowFormValues): boolean {
  if (row.splits.length === 0) return false;
  const resolved = resolveAmount(row.amount) ?? 0;
  const splitsTotal = row.splits.reduce(
    (sum, split) => sum + (parseAmountLoose(split.amount) ?? 0),
    0,
  );
  return Math.abs(splitsTotal - resolved) > 0.01;
}

export function installmentCountOf(row: CreditBatchRowFormValues): number {
  return Number(row.installments || "1");
}

// The whole purchase's signed value (negative for an expense): the typed
// amount, multiplied by the installment count in "perInstallment" mode.
export function signedCreditRowTotal(row: CreditBatchRowFormValues): number | null {
  const resolved = resolveAmount(row.amount);
  if (resolved === null) return null;
  const total =
    row.installmentAmountMode === "perInstallment"
      ? resolved * installmentCountOf(row)
      : resolved;
  return row.type === "expense" ? -total : total;
}

// Normalizes the typed amount to the fixed "12,34" snapshot the Server
// Action receives.
export function normalizeCreditRowAmount(
  row: CreditBatchRowFormValues,
): CreditBatchRowFormValues {
  return {
    ...row,
    amount: (resolveAmount(row.amount) ?? 0).toFixed(2).replace(".", ","),
  };
}
