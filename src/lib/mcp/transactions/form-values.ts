import { dateOnlyKey } from "@/lib/date";
import type {
  CreditTransactionFormValues,
  DebitTransactionFormValues,
} from "@/app/[locale]/(app)/transactions/_schema/schema";
import type { TransactionRow } from "@/app/[locale]/(app)/transactions/_types/types";

// What an MCP "update" call may change. Every field is optional: the
// existing row is turned into the same form values the screen's edit
// sheet prefills (mirrors toFormValues in debit-/credit-transaction-form.tsx),
// and only the fields the caller sent are overwritten before the result
// goes to the screen's own update action — so an MCP edit can't drift
// from what the edit sheet would submit for the same change.
export type TransactionPatch = {
  accountId?: string;
  cardId?: string;
  categoryId?: string;
  description?: string;
  type?: "income" | "expense";
  amount?: string;
  date?: string;
  status?: "PENDING" | "COMPLETED";
  paymentMethod?: "CASH" | "DEBIT_CARD" | "BANK_TRANSFER" | "PIX" | "BOLETO" | "OTHER";
  installments?: number;
  personId?: string;
  splits?: { personId: string; amount: string }[];
};

function splitsFromRow(row: TransactionRow) {
  // Same rule as the edit sheets: more than one split means "divided
  // between people"; zero or one is carried by personId alone.
  return row.splits.length > 1
    ? row.splits.map((split) => ({
        personId: split.personId,
        amount: Math.abs(split.amount).toString(),
      }))
    : [];
}

// Changing who the transaction belongs to without sending a new division
// means "not divided anymore", the same as switching the screen's
// "Dividir com outras pessoas" toggle off.
function patchedSplits(row: TransactionRow, patch: TransactionPatch) {
  if (patch.splits) return patch.splits;
  if (patch.personId) return [];
  return splitsFromRow(row);
}

export function debitFormValuesFromRow(
  row: TransactionRow,
  patch: TransactionPatch,
): DebitTransactionFormValues {
  return {
    accountId: patch.accountId ?? row.accountId,
    categoryId: patch.categoryId ?? row.categoryId ?? "",
    description: patch.description ?? row.description,
    type: patch.type ?? (row.amount < 0 ? "expense" : "income"),
    amount: patch.amount ?? Math.abs(row.amount).toString(),
    date: patch.date ?? dateOnlyKey(row.date),
    status: patch.status ?? row.status,
    paymentMethod: patch.paymentMethod ?? row.paymentMethod ?? "",
    recurrence: "none",
    personId: patch.personId ?? patch.splits?.[0]?.personId ?? row.splits[0]?.personId ?? "",
    splits: patchedSplits(row, patch),
  };
}

export function creditFormValuesFromRow(
  row: TransactionRow,
  patch: TransactionPatch,
): CreditTransactionFormValues {
  return {
    accountId: patch.accountId ?? row.accountId,
    cardId: patch.cardId ?? row.transactionCard?.cardId ?? "",
    categoryId: patch.categoryId ?? row.categoryId ?? "",
    description: patch.description ?? row.description,
    type: patch.type ?? (row.amount < 0 ? "expense" : "income"),
    // An installment row stores ONE installment's share, so the amount is
    // always read and written per installment while editing a group.
    amount: patch.amount ?? Math.abs(row.amount).toString(),
    date: patch.date ?? dateOnlyKey(row.date),
    status: patch.status ?? row.status,
    // Prefilled from the group's own size, never a flat "1": on edit this
    // field means "how many installments the group should have", and
    // sending 1 for an N-installment purchase would delete 2..N.
    installments: String(
      patch.installments ?? (row.installmentGroupId ? (row.installmentCount ?? 1) : 1),
    ),
    installmentAmountMode: row.installmentGroupId ? "perInstallment" : "total",
    recurrence: "none",
    personId: patch.personId ?? patch.splits?.[0]?.personId ?? row.splits[0]?.personId ?? "",
    splits: patchedSplits(row, patch),
  };
}
