// Balance at the end of `dateKey` ("yyyy-MM-dd"): the last day on or
// before it that moved money, or the opening balance when none did.
export function balanceOnDay(
  balances: { opening: number; endOfDay: Record<string, number> },
  dateKey: string,
): number {
  let result = balances.opening;
  let best = "";
  for (const [key, value] of Object.entries(balances.endOfDay)) {
    if (key <= dateKey && key > best) {
      best = key;
      result = value;
    }
  }
  return result;
}
