import type { InvoiceTransactionFilters } from "../_types/types";

// URL param for each filter-sheet field, so a reload keeps them.
export const INVOICE_TRANSACTION_FILTER_PARAMS = {
  categoryId: "category",
  personId: "person",
  type: "type",
  purchaseKind: "purchaseKind",
} as const;

export const DEFAULT_INVOICE_TRANSACTION_FILTERS: InvoiceTransactionFilters = {};

function oneOf<T extends string>(value: string | undefined, values: readonly T[]): T | undefined {
  return values.find((candidate) => candidate === value);
}

// Drops a hand-edited or stale URL value the sheet doesn't offer.
export function sanitizeInvoiceTransactionFilters(
  values: InvoiceTransactionFilters,
): InvoiceTransactionFilters {
  return {
    categoryId: values.categoryId,
    personId: values.personId,
    type: oneOf(values.type, ["all", "income", "expenses"] as const),
    purchaseKind: oneOf(values.purchaseKind, ["all", "single", "installment"] as const),
  };
}
