// Every value the status tabs accept from `?status=` — "all" plus each
// invoice displayStatus (see deriveDisplayStatus in actions.ts).
export const INVOICE_STATUS_FILTERS = [
  "all",
  "OPEN",
  "CLOSED",
  "PARTIALLY_PAID",
  "PAID",
] as const;
