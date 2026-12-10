"use client";

import { todayCalendarDate } from "@/lib/date";
import { useCreditInvoicePreview } from "./use-credit-invoice-preview";

// Everything a credit batch row editor derives from the invoice preview
// queries: which invoice the purchase lands on, which installment that
// would be today, and whether the first installment is already past due
// (the "parcelas já vencidas" choice). Shared by the desktop credit batch
// table and the mobile credit batch screen.
export function useCreditRowInstallments(
  accountId: string,
  date: string,
  installmentCount: number,
) {
  const { invoicePreview, installmentCyclesQuery, currentInvoiceCycle } =
    useCreditInvoicePreview("batch", accountId, date, installmentCount);

  const cycles = installmentCyclesQuery.data;
  const currentInstallmentIndex = currentInvoiceCycle
    ? (cycles?.findIndex(
        (cycle) =>
          new Date(cycle.closingDate).getTime() ===
          new Date(currentInvoiceCycle.closingDate).getTime(),
      ) ?? -1)
    : -1;
  const currentInstallmentNumber =
    currentInstallmentIndex >= 0 ? currentInstallmentIndex + 1 : null;

  // A batch row is always a fresh create, so every cycle counts (no
  // slice(1) offset like the single form's edit path).
  const today = new Date(todayCalendarDate());
  const firstNewInstallmentCycle = cycles?.[0];
  const upcomingInstallmentsCount =
    cycles?.filter((cycle) => new Date(cycle.dueDate) >= today).length ?? 0;
  const firstInstallmentPastDue =
    installmentCount > 1 &&
    Boolean(firstNewInstallmentCycle) &&
    new Date(firstNewInstallmentCycle!.dueDate) < today;
  const isCalculatingInstallments =
    installmentCount > 1 && (installmentCyclesQuery.isFetching || !cycles);

  return {
    invoicePreview,
    currentInstallmentNumber,
    firstNewInstallmentCycle,
    upcomingInstallmentsCount,
    firstInstallmentPastDue,
    isCalculatingInstallments,
  };
}
