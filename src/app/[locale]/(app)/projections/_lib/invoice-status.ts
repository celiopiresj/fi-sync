// Message key under `detail.categoryView.invoiceStatus.*` for an invoice
// status (camelCase, so PARTIALLY_PAID → partiallyPaid).
const invoiceStatusKeys: Record<string, string> = {
  OPEN: "open",
  CLOSED: "closed",
  PARTIALLY_PAID: "partiallyPaid",
  PAID: "paid",
};

export function invoiceStatusKey(status: string | undefined): string {
  return invoiceStatusKeys[status ?? "OPEN"] ?? "open";
}
