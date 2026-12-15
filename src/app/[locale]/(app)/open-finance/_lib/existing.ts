import type { ProcessValues } from "@/lib/open-finance/schema";
import type { PreviewRow, Review, Source } from "../_types/types";

// Options of the "already recorded" picker in the review: exact matches
// (same date and amount as the bank) first, then the transactions picked
// by hand, each labelled with its own date and amount so the owner can
// tell which one it is.
export function linkOptions(review: Review, formatDate: (date: string) => string, formatAmount: (amount: string) => string) {
  const label = (description: string, date: string, amount: string) =>
    `${description} · ${formatDate(date)} · ${formatAmount(amount)}`;
  return [
    ...review.matches.map((match) => ({ value: match.id, label: label(match.description, review.date, review.amount) })),
    ...review.candidates.map((candidate) => ({ value: candidate.id, label: label(candidate.description, candidate.date, candidate.amount) })),
  ];
}

// "Already recorded" reuses the regular processing path: a row with a
// matching transaction is linked to it (`match`), any other row only gets
// an import receipt (`ignore`). The bank values shown in the list go along
// so the server refuses the write if the bank changed the row meanwhile.
export function existingProcessValues(source: Source, row: PreviewRow & { amount: string }): ProcessValues {
  return {
    mode: row.existing ? "match" : "ignore",
    sourceId: source.id,
    transactionId: row.id,
    existingTransactionId: row.existing?.id ?? "",
    expectedDestination: { accountId: source.accountId ?? "", cardId: source.cardId ?? "", fromDate: source.fromDate ?? "" },
    expectedAmount: row.amount,
    expectedDate: row.date,
    expectedDescription: row.description,
  };
}
