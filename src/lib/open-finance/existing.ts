import { addDays } from "date-fns";
import type { Prisma } from "@/generated/prisma/client";
import { prisma } from "@/lib/prisma";
import { dateOnlyKey, fromAppZoned, parseCalendarDate, toAppZoned } from "@/lib/date";

type PreviewCandidate = { id: string; date: string; amount: string | null };

// Finds, for each bank row, a transaction already in the destination with
// the same date and amount that no import receipt points to yet — usually
// one the owner entered by hand before using Open Finance. Each existing
// transaction is offered to at most one bank row, so two identical bank
// rows never get linked to the same manual entry.
export async function findExistingMatches(userId: string, accountId: string, rows: PreviewCandidate[], db: Prisma.TransactionClient = prisma) {
  const priced = rows.filter((row): row is PreviewCandidate & { amount: string } => row.amount !== null);
  const matches = new Map<string, { id: string; description: string }>();
  if (priced.length === 0) return matches;
  const candidates = await db.transaction.findMany({
    where: {
      userId, accountId, openFinanceImports: { none: {} },
      OR: priced.map((row) => ({ date: parseCalendarDate(row.date), amount: row.amount })),
    },
    select: { id: true, description: true, date: true, amount: true },
    orderBy: { createdAt: "asc" },
  });
  const used = new Set<string>();
  for (const row of priced) {
    const match = candidates.find((entry) => !used.has(entry.id) &&
      dateOnlyKey(entry.date) === row.date && entry.amount.toFixed(2) === row.amount);
    if (!match) continue;
    used.add(match.id);
    matches.set(row.id, { id: match.id, description: match.description });
  }
  return matches;
}

// The owner may link a bank row by hand to a transaction whose date or
// amount differs from the bank's (entered on the purchase date, typed with
// a different value, ...). Only transactions this many days around the
// bank date are offered, and the server accepts nothing outside it.
export const MANUAL_LINK_WINDOW_DAYS = 45;
const MANUAL_LINK_LIMIT = 60;

export function manualLinkRange(date: Date) {
  const zoned = toAppZoned(date);
  return {
    gte: fromAppZoned(addDays(zoned, -MANUAL_LINK_WINDOW_DAYS)),
    lte: fromAppZoned(addDays(zoned, MANUAL_LINK_WINDOW_DAYS)),
  };
}

// Transactions of the destination that are not linked to any import yet
// and are not exact matches (those come in the review's `matches`): same
// amount first, then the closest dates.
export async function findManualLinkCandidates(userId: string, accountId: string, date: Date, amount: string, db: Prisma.TransactionClient = prisma) {
  const rows = await db.transaction.findMany({
    where: {
      userId, accountId, isInitialBalance: false, openFinanceImports: { none: {} },
      date: manualLinkRange(date), NOT: { date, amount },
    },
    select: { id: true, description: true, date: true, amount: true },
    take: 500,
  });
  const distance = (entry: Date) => Math.abs(entry.getTime() - date.getTime());
  return rows
    .sort((a, b) => Number(b.amount.toFixed(2) === amount) - Number(a.amount.toFixed(2) === amount) ||
      distance(a.date) - distance(b.date) || a.description.localeCompare(b.description))
    .slice(0, MANUAL_LINK_LIMIT)
    .map((entry) => ({ id: entry.id, description: entry.description, date: dateOnlyKey(entry.date), amount: entry.amount.toFixed(2) }));
}
