import { prisma } from "@/lib/prisma";
import { parseCalendarDate, todayCalendarDate } from "@/lib/date";

// A transaction only stays PENDING while its date is still ahead (a
// recurrence's or installment's future occurrence, a scheduled bill) —
// once that day arrives it flips to COMPLETED on its own, the same
// `date <= today` rule every generation loop already applies when it
// first writes a row. Nothing else ever revisits the status after
// creation, so without this a recurring charge stayed "Pendente" (with
// its "mark as completed" button) forever.
//
// Every account type: balances are already date-based
// (src/lib/account-balance.ts), so a past-dated PENDING row was counted
// as spent anyway and flipping it only drops the badge. A single
// idempotent updateMany — cheap enough to run on every entry into the app
// ((app) layout) and before listing transactions or invoices.
export async function completePastPendingTransactions(userId: string) {
  await prisma.transaction.updateMany({
    where: {
      userId,
      status: "PENDING",
      date: { lte: parseCalendarDate(todayCalendarDate()) },
    },
    data: { status: "COMPLETED" },
  });
}
