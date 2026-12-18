import type { RecurrenceSheetFilters } from "../_schema/schema";
import { ALL_NON_CARD_ACCOUNTS_FILTER } from "../_constants/constants";

// URL param for each FiltersSheet field, so a reload keeps them. Same
// short names as the transactions screen's.
export const RECURRENCE_FILTER_PARAMS = {
  accountId: "account",
  categoryId: "category",
  personId: "person",
  type: "type",
  status: "status",
} as const;

// Débito is the screen's default tab — page.tsx's own initial fetch uses
// this same account filter.
export const DEFAULT_RECURRENCE_FILTERS: RecurrenceSheetFilters = {
  accountId: ALL_NON_CARD_ACCOUNTS_FILTER,
};

function oneOf<T extends string>(value: string | undefined, values: readonly T[]): T | undefined {
  return values.find((candidate) => candidate === value);
}

// Drops a hand-edited or stale URL value listRecurrences doesn't accept.
export function sanitizeRecurrenceFilters(
  values: RecurrenceSheetFilters,
): RecurrenceSheetFilters {
  return {
    accountId: values.accountId,
    categoryId: values.categoryId,
    personId: values.personId,
    type: oneOf(values.type, ["all", "income", "expenses"] as const),
    status: oneOf(values.status, ["active", "finished", "all"] as const),
  };
}
