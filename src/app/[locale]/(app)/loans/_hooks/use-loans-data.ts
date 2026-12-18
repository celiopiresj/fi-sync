"use client";

import { useCallback, useMemo } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { listLoans, type LoanFilters } from "../actions";
import type { LoanRow } from "../_types/types";

// Owns the `["loans", filters]` query and its invalidation, so
// LoansView stays declarative (AGENTS.md) — same split as invoices' own
// useInvoicesData.
const NO_LOANS: LoanRow[] = [];

export function useLoansData(
  filters: LoanFilters,
  initialLoans: LoanRow[],
  useInitialData: boolean,
) {
  const queryClient = useQueryClient();

  const queryKey = useMemo(() => ["loans", filters] as const, [filters]);
  const { data } = useQuery({
    queryKey,
    queryFn: () => listLoans(filters),
    initialData: useInitialData ? initialLoans : undefined,
  });
  // Nothing (the view shows a loading state) until the current filters
  // have data — never `initialLoans`, seeded for the unfiltered list.
  const loans = data ?? NO_LOANS;
  const isLoading = data === undefined;

  const invalidate = useCallback(() => {
    queryClient.invalidateQueries({ queryKey: ["loans"] });
    // Registering/undoing a payment creates/deletes a real Transaction on
    // an account and a Person split, same cross-screen impact
    // useInvoicesData's own invalidate has for payInvoice.
    queryClient.invalidateQueries({ queryKey: ["transactions"] });
    queryClient.invalidateQueries({ queryKey: ["accounts"] });
  }, [queryClient]);

  return { loans, isLoading, invalidate };
}
