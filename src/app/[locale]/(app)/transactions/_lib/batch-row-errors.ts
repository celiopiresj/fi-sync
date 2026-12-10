// Maps the first failing Zod issue of a batch row (createTransactionsBatch /
// createCreditTransactionsBatch) to the scrn-transactions message key that
// names the field, so the Server Actions never echo raw Zod text
// ("Too small: expected string…") to the user. Null when the field has no
// friendly name — the caller then falls back to a generic message.
const FIELD_LABEL_KEYS: Record<string, string> = {
  accountId: "batch.columns.account",
  cardId: "fields.card.holderLabel",
  categoryId: "fields.category.label",
  personId: "fields.person.label",
  description: "fields.description.label",
  date: "fields.date.label",
  amount: "fields.amount.label",
  paymentMethod: "batch.columns.paymentMethod",
  installments: "batch.columns.installments",
  splits: "batch.columns.splits",
};

export function batchIssueFieldKey(
  path: readonly PropertyKey[] | undefined,
): string | null {
  const field = path?.[0];
  return typeof field === "string" ? (FIELD_LABEL_KEYS[field] ?? null) : null;
}
