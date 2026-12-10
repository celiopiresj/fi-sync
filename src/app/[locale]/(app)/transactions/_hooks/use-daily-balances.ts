"use client";

import { useQuery } from "@tanstack/react-query";
import { getDailyBalances } from "../actions";

// End-of-day bank balance for the group headers. Keyed only on the
// period and the account: the balance is the real money in the account,
// so the category/search/type filters don't change it.
export function useDailyBalances(
  from: string | undefined,
  to: string | undefined,
  accountId: string | undefined,
) {
  return useQuery({
    queryKey: ["daily-balances", from, to, accountId] as const,
    queryFn: () => getDailyBalances(from, to, accountId),
  });
}
