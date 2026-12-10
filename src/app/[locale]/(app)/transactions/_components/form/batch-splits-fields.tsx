"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { useFormatter, useTranslations } from "next-intl";
import { AmountInput } from "@/components/form/amount-field";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { formatPersonName } from "@/lib/format-person-name";
import { PlusIcon, TrashIcon } from "@phosphor-icons/react";
import type { BatchRowFormValues } from "../../_schema/schema";
import {
  centsToAmountString,
  parseAmountLoose,
  resolveAmount,
  toCents,
} from "../../_lib/batch-amounts";
import type { PersonOption } from "../../_types/types";
import { ChipSelect } from "./chip-select";
import { CreatePersonInline } from "./create-person-inline";

type BatchSplitsFieldsProps = {
  // The subset of a batch row (debit or credit) the split card reads —
  // both row shapes carry these four fields with the same meaning.
  value: Pick<BatchRowFormValues, "amount" | "personId" | "type" | "splits">;
  onChange: (patch: { splits: BatchRowFormValues["splits"] }) => void;
  people: PersonOption[];
};

// The "Dividir com outras pessoas" card of a batch row, along with its
// split arithmetic — shared by the debit batch (BatchRowFields) and the
// credit-card batch (CreditBatchTransactionTable) so both divide a row
// the exact same way. Callers mount it with a `key` tied to the row
// being edited: the effects below are written against one row's
// lifetime (remounting re-arms `isFirstTotalRender`).
export function BatchSplitsFields({ value, onChange, people }: BatchSplitsFieldsProps) {
  const t = useTranslations("scrn-transactions");
  const format = useFormatter();

  // Derived from the row itself on mount: a row with splits is by
  // definition one that was divided.
  const [isDividing, setIsDividing] = useState(() => value.splits.length > 0);

  // The latest splits, including patches already sent in this same
  // commit. Several effects below can fire in one commit (e.g. turning
  // the toggle on runs the "seed payer", "sync payer person" and "sync
  // payer amount" effects together); reading the render's `splits` in
  // each of them let a later effect overwrite an earlier one's patch
  // with a stale array — which is how a divided row could reach the
  // server with its payer split missing or a part with an empty
  // personId. Every effect builds on this ref instead.
  const splitsRef = useRef(value.splits);
  useLayoutEffect(() => {
    splitsRef.current = value.splits;
  });

  function patch(next: { splits: BatchRowFormValues["splits"] }) {
    splitsRef.current = next.splits;
    onChange(next);
  }

  // --- Person split math (identical to debit-transaction-form.tsx's own,
  // adapted from TanStack Form field ops to plain value/onChange) -------
  const splits = value.splits;
  const secondaries = splits.slice(1);
  const totalCents = toCents(resolveAmount(value.amount));
  const secondaryCentsList = secondaries.map((split) =>
    toCents(parseAmountLoose(split.amount)),
  );
  const secondaryCentsSum = secondaryCentsList.reduce((sum, c) => sum + c, 0);
  const primaryAmountCents = totalCents - secondaryCentsSum;
  const primaryAmountDisplay = centsToAmountString(
    Math.max(primaryAmountCents, 0),
  );
  const isOverAllocated = primaryAmountCents < 0;
  const primaryPerson = people.find((person) => person.id === value.personId);
  const sign = value.type === "expense" ? -1 : 1;

  useEffect(() => {
    if (isDividing) {
      if (splitsRef.current.length === 0) {
        patch({
          splits: [
            { personId: value.personId, amount: centsToAmountString(totalCents) },
          ],
        });
      }
    } else if (splitsRef.current.length > 0) {
      patch({ splits: [] });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isDividing]);

  useEffect(() => {
    if (!isDividing) return;
    if (splitsRef.current[0]?.personId !== value.personId) {
      patch({
        splits: splitsRef.current.map((s, i) =>
          i === 0 ? { ...s, personId: value.personId } : s,
        ),
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value.personId, isDividing]);

  useEffect(() => {
    if (!isDividing) return;
    const next = centsToAmountString(primaryAmountCents);
    if (splitsRef.current[0]?.amount !== next) {
      patch({
        splits: splitsRef.current.map((s, i) => (i === 0 ? { ...s, amount: next } : s)),
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [primaryAmountCents, isDividing]);

  const isFirstTotalRender = useRef(true);
  useEffect(() => {
    if (isFirstTotalRender.current) {
      isFirstTotalRender.current = false;
      return;
    }
    if (splitsRef.current.length <= 1) return;
    const peopleCount = splitsRef.current.length;
    const share = Math.floor(totalCents / peopleCount);
    const shareStr = centsToAmountString(share);
    patch({
      splits: splitsRef.current.map((s, i) => (i === 0 ? s : { ...s, amount: shareStr })),
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [totalCents]);

  useEffect(() => {
    if (secondaries.length !== 1) return;
    const maxCents = Math.max(totalCents - 1, 0);
    if (secondaryCentsList[0] > maxCents) {
      const clamped = centsToAmountString(maxCents);
      if (splitsRef.current[1]?.amount !== clamped) {
        patch({
          splits: splitsRef.current.map((s, i) => (i === 1 ? { ...s, amount: clamped } : s)),
        });
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [totalCents, secondaryCentsList[0], secondaries.length]);

  // Same "redistribute if pristine, else come in at zero" rule as
  // debit-transaction-form.tsx's own handleAddSecondaryPerson.
  function handleAddSecondaryPerson(newPersonId = "") {
    const peopleCountBefore = splits.length;
    const shareBefore =
      peopleCountBefore > 0 ? Math.floor(totalCents / peopleCountBefore) : 0;
    const isPristine = secondaryCentsList.every((cents) => cents === shareBefore);

    if (isPristine) {
      const peopleCountAfter = peopleCountBefore + 1;
      const shareAfter = Math.floor(totalCents / peopleCountAfter);
      const shareAfterStr = centsToAmountString(shareAfter);
      const redistributed = splits.map((s, i) =>
        i === 0 ? s : { ...s, amount: shareAfterStr },
      );
      patch({
        splits: [...redistributed, { personId: newPersonId, amount: shareAfterStr }],
      });
    } else {
      patch({ splits: [...splits, { personId: newPersonId, amount: "0,00" }] });
    }
  }

  function handleRemoveSecondary(index: number) {
    patch({ splits: splits.filter((_, i) => i !== index) });
  }

  if (people.length <= 1) return null;

  return (
        <div className="flex flex-col gap-2 rounded-md border border-border/60 p-2">
          <div className="flex items-center justify-between gap-3">
            <div>
              <p className="text-xs font-medium">{t("splits.toggleLabel")}</p>
              {!value.personId && (
                <p className="text-[11px] text-muted-foreground">
                  {t("splits.needsPersonFirst")}
                </p>
              )}
            </div>
            <Switch
              checked={isDividing}
              onCheckedChange={setIsDividing}
              disabled={!value.personId}
            />
          </div>

          {isDividing && (
            <div className="flex flex-col gap-2">
              <div className="flex items-center justify-between gap-2 rounded-md border border-border/60 p-2">
                <div className="flex flex-col">
                  <span className="text-[11px] text-muted-foreground">
                    {t("splits.payerLabel")}
                  </span>
                  <span className="text-xs font-medium">
                    {primaryPerson ? formatPersonName(primaryPerson.name) : "—"}
                  </span>
                </div>
                <span className="text-xs font-medium tabular-nums">
                  {format.number(
                    sign * Number(primaryAmountDisplay.replace(",", ".")),
                    { style: "currency", currency: "BRL" },
                  )}
                </span>
              </div>

              {isOverAllocated && (
                <p className="text-[11px] text-negative">
                  {t("splits.exceeds", {
                    value: format.number(Math.abs(primaryAmountCents) / 100, {
                      style: "currency",
                      currency: "BRL",
                    }),
                  })}
                </p>
              )}

              {secondaries.map((split, i) => {
                const index = i + 1;
                return (
                  <div key={index} className="flex items-center gap-1.5">
                    <ChipSelect
                      label={t("fields.person.label")}
                      value={split.personId}
                      onChange={(next) =>
                        patch({
                          splits: splits.map((s, si) =>
                            si === index ? { ...s, personId: next } : s,
                          ),
                        })
                      }
                      options={people.map((person) => ({
                        value: person.id,
                        label: person.name,
                      }))}
                      formatDisplay={formatPersonName}
                      sheetTitle={t("fields.person.label")}
                    />
                    <AmountInput
                      className="w-24"
                      value={split.amount}
                      onChange={(next) =>
                        patch({
                          splits: splits.map((s, si) =>
                            si === index ? { ...s, amount: next } : s,
                          ),
                        })
                      }
                      placeholder={t("fields.amount.placeholder")}
                    />
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon-sm"
                      onClick={() => handleRemoveSecondary(index)}
                    >
                      <TrashIcon />
                      <span className="sr-only">{t("splits.remove")}</span>
                    </Button>
                  </div>
                );
              })}

              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 px-1">
                <button
                  type="button"
                  onClick={() => handleAddSecondaryPerson()}
                  className="flex items-center gap-1.5 text-left text-[11px] text-primary transition-colors hover:underline"
                >
                  <PlusIcon className="size-3.5" />
                  {t("splits.addPerson")}
                </button>
                <CreatePersonInline
                  label={t("splits.newPerson")}
                  triggerClassName="px-1.5"
                  onCreated={(person) => handleAddSecondaryPerson(person.id)}
                />
              </div>
            </div>
          )}
        </div>
  );
}
