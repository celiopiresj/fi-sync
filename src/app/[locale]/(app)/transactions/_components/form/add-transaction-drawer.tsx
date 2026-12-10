"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import {
  Drawer,
  DrawerClose,
  DrawerContent,
  DrawerDescription,
  DrawerHeader,
  DrawerTitle,
} from "@/components/ui/drawer";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import {
  ArrowsLeftRightIcon,
  CaretLeftIcon,
  CaretRightIcon,
  CreditCardIcon,
  FileArrowUpIcon,
  ListChecksIcon,
  SpinnerIcon,
  SwapIcon,
  XIcon,
} from "@phosphor-icons/react";
import { toast } from "sonner";
import { useQuickAddTransactionOptions } from "@/hooks/use-quick-add-transaction-options";
import { useQuickAddTransactionMutations } from "@/hooks/use-quick-add-transaction-mutations";
import { DebitTransactionForm } from "./debit-transaction-form";
import { CreditTransactionForm } from "./credit-transaction-form";
import { BatchTransactionMobile } from "./batch-transaction-mobile";
import { CreditBatchTransactionMobile } from "./credit-batch-transaction-mobile";
import { ImportStatementScreen } from "../import/import-statement-screen";
import { TransferForm } from "./transfer-form";

type Step =
  | "choose"
  | "debit"
  | "credit"
  | "transfer"
  | "batchChoose"
  | "batch"
  | "creditBatch"
  | "import";

type AddTransactionDrawerProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
};

// The FAB's "nova transação" bottom sheet (mounted once by
// MobileNavShell). Deliberately just a mobile-friendly entry point onto
// the exact same forms/Server Actions/validation /transactions itself
// uses (DebitTransactionForm/CreditTransactionForm/createTransactionsBatch)
// — no custom amount keypad or bespoke UI, per the design decision
// behind this screen.
export function AddTransactionDrawer({ open, onOpenChange }: AddTransactionDrawerProps) {
  const t = useTranslations("scrn-transactions");
  const [step, setStep] = useState<Step>("choose");
  const { data: options, isLoading } = useQuickAddTransactionOptions(open);
  const {
    submitDebit,
    submitCredit,
    submitBatch,
    submitCreditBatch,
    submitTransfer,
  } = useQuickAddTransactionMutations();

  function handleOpenChange(nextOpen: boolean) {
    if (!nextOpen) setStep("choose");
    onOpenChange(nextOpen);
  }

  function handleBatchSuccess(count: number) {
    toast.success(t("toast.batchCreated", { count }));
    handleOpenChange(false);
  }

  // Everything past the chooser is a full-screen page rather than a
  // sheet — see the DrawerContent className below.
  const isFormStep = step !== "choose" && step !== "batchChoose";

  return (
    <Drawer
      direction="bottom"
      open={open}
      onOpenChange={handleOpenChange}
    >
      <DrawerContent
        closeLabel={t("aria.close")}
        // The form step is a full-screen page, not a sheet: it drops the
        // swipe-away grab bar and the floating top-right close for a
        // close control docked in its own header instead. The chooser
        // stays a real bottom sheet and keeps both.
        showDragHandle={!isFormStep}
        showCloseButton={!isFormStep}
        className={cn(
          "flex flex-col",
          // Only the form fills the screen — the chooser is two rows and
          // stays at the primitive's content height, so picking a type
          // is a glance rather than a full-screen takeover.
          isFormStep && [
            // DrawerContent caps a bottom drawer at 80vh and pushes it 6rem
            // down via its own `data-[vaul-drawer-direction=bottom]:max-h-[80vh]`
            // / `:mt-24` rules, so the override repeats that same
            // `data-[vaul-drawer-direction=bottom]:` prefix (AGENTS.md's
            // Radix/Vaul override rule). `max-h-dvh`, specifically, and not
            // `max-h-none`: tailwind-merge does not treat `max-h-none` as
            // conflicting with `max-h-[80vh]`, so that pair both survives
            // into the DOM at equal specificity and only stylesheet order
            // decides the winner. `max-h-dvh` is deduped, which drops the
            // cap outright. `dvh` over `vh`/`full` because in the browser
            // (not installed) the collapsing URL bar makes `100vh` taller
            // than what is actually on screen.
            "h-dvh data-[vaul-drawer-direction=bottom]:mt-0 data-[vaul-drawer-direction=bottom]:max-h-dvh",
            // Full-bleed on top of full-height: the primitive floats the
            // sheet 2 units inside the viewport and paints its surface as a
            // rounded, bordered `before:` layer inset by the same amount.
            // At full screen that reads as a card with the overlay showing
            // through its corners, so the inset and the rounding go too.
            "p-0 before:inset-0 before:rounded-none before:border-0",
          ],
        )}
      >
        {step === "choose" && (
          <>
            <DrawerHeader>
              <DrawerTitle>{t("quickAdd.title")}</DrawerTitle>
              <DrawerDescription>{t("quickAdd.subtitle")}</DrawerDescription>
            </DrawerHeader>
            <div className="flex flex-col gap-2 px-4 pb-6">
              <button
                type="button"
                onClick={() => setStep("debit")}
                className="flex items-center gap-3 rounded-lg border border-border p-3.5 text-left"
              >
                <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-positive/10 text-positive">
                  <ArrowsLeftRightIcon className="size-5" />
                </span>
                <div className="flex min-w-0 flex-1 flex-col">
                  <span className="text-sm font-medium">
                    {t("quickAdd.debitOption.title")}
                  </span>
                  <span className="text-xs text-muted-foreground">
                    {t("quickAdd.debitOption.subtitle")}
                  </span>
                </div>
                <CaretRightIcon className="size-4 shrink-0 text-muted-foreground" />
              </button>
              <button
                type="button"
                onClick={() => setStep("credit")}
                className="flex items-center gap-3 rounded-lg border border-border p-3.5 text-left"
              >
                <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-muted text-muted-foreground">
                  <CreditCardIcon className="size-5" />
                </span>
                <div className="flex min-w-0 flex-1 flex-col">
                  <span className="text-sm font-medium">
                    {t("quickAdd.creditOption.title")}
                  </span>
                  <span className="text-xs text-muted-foreground">
                    {t("quickAdd.creditOption.subtitle")}
                  </span>
                </div>
                <CaretRightIcon className="size-4 shrink-0 text-muted-foreground" />
              </button>
              <button
                type="button"
                onClick={() => setStep("transfer")}
                className="flex items-center gap-3 rounded-lg border border-border p-3.5 text-left"
              >
                <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-muted text-muted-foreground">
                  <SwapIcon className="size-5" />
                </span>
                <div className="flex min-w-0 flex-1 flex-col">
                  <span className="text-sm font-medium">
                    {t("quickAdd.transferOption.title")}
                  </span>
                  <span className="text-xs text-muted-foreground">
                    {t("quickAdd.transferOption.subtitle")}
                  </span>
                </div>
                <CaretRightIcon className="size-4 shrink-0 text-muted-foreground" />
              </button>
              <button
                type="button"
                onClick={() => setStep("batchChoose")}
                className="flex items-center gap-3 rounded-lg border border-border p-3.5 text-left"
              >
                <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
                  <ListChecksIcon className="size-5" />
                </span>
                <div className="flex min-w-0 flex-1 flex-col">
                  <span className="text-sm font-medium">
                    {t("quickAdd.batchOption.title")}
                  </span>
                  <span className="text-xs text-muted-foreground">
                    {t("quickAdd.batchOption.subtitle")}
                  </span>
                </div>
                <CaretRightIcon className="size-4 shrink-0 text-muted-foreground" />
              </button>
              <button
                type="button"
                onClick={() => setStep("import")}
                className="flex items-center gap-3 rounded-lg border border-border p-3.5 text-left"
              >
                <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
                  <FileArrowUpIcon className="size-5" />
                </span>
                <div className="flex min-w-0 flex-1 flex-col">
                  <span className="text-sm font-medium">
                    {t("quickAdd.importOption.title")}
                  </span>
                  <span className="text-xs text-muted-foreground">
                    {t("quickAdd.importOption.subtitle")}
                  </span>
                </div>
                <CaretRightIcon className="size-4 shrink-0 text-muted-foreground" />
              </button>
            </div>
          </>
        )}

        {/* "Adicionar em lote" asks where the purchases were made before
            going full screen: the debit and credit-card batches are
            different row shapes (payment method vs. card, installments
            and invoice preview), so each gets its own screen rather than
            a toggle inside one. Stays a bottom sheet like the chooser. */}
        {step === "batchChoose" && (
          <>
            <DrawerHeader>
              <DrawerTitle>{t("quickAdd.batchChoose.title")}</DrawerTitle>
              <DrawerDescription>{t("quickAdd.batchChoose.subtitle")}</DrawerDescription>
            </DrawerHeader>
            <div className="flex flex-col gap-2 px-4 pb-6">
              <button
                type="button"
                onClick={() => setStep("batch")}
                className="flex items-center gap-3 rounded-lg border border-border p-3.5 text-left"
              >
                <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-positive/10 text-positive">
                  <ArrowsLeftRightIcon className="size-5" aria-hidden="true" />
                </span>
                <div className="flex min-w-0 flex-1 flex-col">
                  <span className="text-sm font-medium">
                    {t("quickAdd.debitBatchOption.title")}
                  </span>
                  <span className="text-xs text-muted-foreground">
                    {t("quickAdd.debitBatchOption.subtitle")}
                  </span>
                </div>
                <CaretRightIcon className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => setStep("creditBatch")}
                className="flex items-center gap-3 rounded-lg border border-border p-3.5 text-left"
              >
                <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-muted text-muted-foreground">
                  <CreditCardIcon className="size-5" aria-hidden="true" />
                </span>
                <div className="flex min-w-0 flex-1 flex-col">
                  <span className="text-sm font-medium">
                    {t("quickAdd.creditBatchOption.title")}
                  </span>
                  <span className="text-xs text-muted-foreground">
                    {t("quickAdd.creditBatchOption.subtitle")}
                  </span>
                </div>
                <CaretRightIcon className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
              </button>
              <Button
                type="button"
                variant="ghost"
                className="self-start"
                onClick={() => setStep("choose")}
              >
                <CaretLeftIcon aria-hidden="true" />
                {t("batch.mobile.back")}
              </Button>
            </div>
          </>
        )}

        {step === "creditBatch" &&
          (isLoading || !options ? (
            <div className="flex flex-1 items-center justify-center">
              <SpinnerIcon className="size-5 animate-spin text-muted-foreground" />
            </div>
          ) : (
            // Same "renders its own header and sticky footer" arrangement
            // as the debit batch below, and the same toast/close +
            // invalidation on success (submitCreditBatch invalidates the
            // same query set as submitBatch).
            <CreditBatchTransactionMobile
              accounts={options.accounts}
              categories={options.categories}
              people={options.people}
              defaultPersonId={options.defaultPersonId}
              defaultAccountId={options.defaultCreditAccountId ?? null}
              onSubmit={submitCreditBatch}
              onSuccess={handleBatchSuccess}
              onBack={() => setStep("batchChoose")}
            />
          ))}

        {step === "batch" &&
          (isLoading || !options ? (
            <div className="flex flex-1 items-center justify-center">
              <SpinnerIcon className="size-5 animate-spin text-muted-foreground" />
            </div>
          ) : (
            // Renders its own header and sticky footer (its subtitle and
            // totals both count rows, which is state it owns), so unlike
            // the two single-transaction steps it isn't wrapped in a
            // DrawerHeader here.
            <BatchTransactionMobile
              accounts={options.accounts}
              categories={options.categories}
              people={options.people}
              defaultPersonId={options.defaultPersonId}
              onSubmit={submitBatch}
              onSuccess={handleBatchSuccess}
            />
          ))}

        {step === "import" &&
          (isLoading || !options ? (
            <div className="flex flex-1 items-center justify-center">
              <SpinnerIcon className="size-5 animate-spin text-muted-foreground" />
            </div>
          ) : (
            // Same "renders its own header and footer" arrangement as the
            // batch step above, for the same reason: its header changes
            // with the step it is on (escolher origem vs. conferir).
            // That visible title isn't a DrawerTitle, though — the screen
            // is shared with /transactions' sheet, which has no Vaul
            // context at all — so the accessible name Radix requires on
            // the content is supplied here instead.
            <>
              <DrawerTitle className="sr-only">{t("import.title")}</DrawerTitle>
              <ImportStatementScreen
                accounts={options.accounts}
                categories={options.categories}
                people={options.people}
                defaultPersonId={options.defaultPersonId}
                onSubmitDebit={submitBatch}
                onSubmitCredit={submitCreditBatch}
                onSuccess={handleBatchSuccess}
                onClose={() => handleOpenChange(false)}
              />
            </>
          ))}

        {(step === "debit" || step === "credit" || step === "transfer") && (
          <div className="flex flex-1 flex-col overflow-hidden">
            <DrawerHeader className="flex-row items-center gap-2 space-y-0 pb-2">
              <DrawerClose asChild>
                <Button variant="ghost" size="icon-sm" aria-label={t("aria.close")}>
                  <XIcon />
                </Button>
              </DrawerClose>
              <DrawerTitle>
                {t(
                  step === "debit"
                    ? "dialog.create.title"
                    : step === "credit"
                      ? "dialog.createCredit.title"
                      : "transfer.title",
                )}
              </DrawerTitle>
            </DrawerHeader>

            <div className="flex-1 overflow-y-auto px-4 pb-4">
              {isLoading || !options ? (
                <div className="flex items-center justify-center py-10">
                  <SpinnerIcon className="size-5 animate-spin text-muted-foreground" />
                </div>
              ) : step === "debit" ? (
                <DebitTransactionForm
                  isEditing={false}
                  initialValues={null}
                  accounts={options.accounts}
                  categories={options.categories}
                  people={options.people}
                  defaultPersonId={options.defaultPersonId}
                  defaultAccountId={options.defaultDebitAccountId}
                  onSubmit={submitDebit}
                  onSuccess={() => handleOpenChange(false)}
                />
              ) : step === "credit" ? (
                <CreditTransactionForm
                  isEditing={false}
                  initialValues={null}
                  accounts={options.accounts}
                  categories={options.categories}
                  people={options.people}
                  defaultPersonId={options.defaultPersonId}
                  defaultAccountId={options.defaultCreditAccountId ?? undefined}
                  onSubmit={submitCredit}
                  onSuccess={() => handleOpenChange(false)}
                />
              ) : (
                <TransferForm
                  accounts={options.accounts}
                  categories={options.categories}
                  people={options.people}
                  defaultAccountId={options.defaultDebitAccountId}
                  onSubmit={submitTransfer}
                  onSuccess={() => handleOpenChange(false)}
                />
              )}
            </div>
          </div>
        )}
      </DrawerContent>
    </Drawer>
  );
}
