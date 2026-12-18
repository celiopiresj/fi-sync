import type { SheetFilters } from "../_types/types";
import { ALL_NON_CARD_ACCOUNTS_FILTER } from "../_constants/constants";

// URL param for each FiltersSheet field. The short `account`/`category`/
// `person`/`type` names predate this map (links from the projections and
// account screens use them) and must keep working.
export const SHEET_FILTER_PARAMS = {
  accountId: "account",
  categoryId: "category",
  personId: "person",
  type: "type",
  dateBasis: "dateBasis",
  purchaseKind: "purchaseKind",
  recurrence: "recurrence",
  dateFrom: "from",
  dateTo: "to",
} as const;

// Débito is the screen's default tab — page.tsx's own initial fetch uses
// this same account filter.
export const DEFAULT_SHEET_FILTERS: SheetFilters = {
  accountId: ALL_NON_CARD_ACCOUNTS_FILTER,
};

function oneOf<T extends string>(value: string | undefined, values: readonly T[]): T | undefined {
  return values.find((candidate) => candidate === value);
}

function calendarDate(value: string | undefined): string | undefined {
  return value && /^\d{4}-\d{2}-\d{2}$/.test(value) ? value : undefined;
}

// Drops any hand-edited or stale URL value the query doesn't accept,
// instead of sending it on to listTransactions.
export function sanitizeSheetFilters(values: SheetFilters): SheetFilters {
  return {
    accountId: values.accountId,
    categoryId: values.categoryId,
    personId: values.personId,
    type: oneOf(values.type, ["all", "income", "expenses"] as const),
    dateBasis: oneOf(values.dateBasis, ["due", "purchase"] as const),
    purchaseKind: oneOf(values.purchaseKind, ["all", "single", "installment"] as const),
    recurrence: oneOf(values.recurrence, ["all", "recurring", "oneOff"] as const),
    dateFrom: calendarDate(values.dateFrom),
    dateTo: calendarDate(values.dateTo),
  };
}

// What page.tsx fetched for `initialTransactions`: only the month and the
// four link params it reads. Any other filter restored from the URL makes
// the view fetch on its own instead of trusting that seed.
export function serverSeededSheetFilters(searchParams: {
  get: (name: string) => string | null;
}): SheetFilters {
  const type = searchParams.get("type");
  return {
    accountId: searchParams.get("account") || ALL_NON_CARD_ACCOUNTS_FILTER,
    categoryId: searchParams.get("category") || undefined,
    personId: searchParams.get("person") || undefined,
    type: type === "income" || type === "expenses" ? type : undefined,
  };
}
