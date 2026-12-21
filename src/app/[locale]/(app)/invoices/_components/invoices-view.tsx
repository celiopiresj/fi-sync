"use client";

import { DataTable } from "@/components/data-table/data-table";
import { KpiCard, KpiGrid } from "@/components/screen/kpi-card";
import { PageHeader, PeriodStepper } from "@/components/screen/page-header";
import { SearchInput } from "@/components/screen/search-input";
import {
  ViewModeToggle,
  viewModeCodec,
} from "@/components/screen/view-mode-toggle";
import {
  enumCodec,
  monthCodec,
  optionalStringCodec,
  stringCodec,
  useUrlState,
} from "@/hooks/use-url-state";
import { INVOICE_STATUS_FILTERS } from "../_constants/constants";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardAction,
  CardContent,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { Link, useRouter } from "@/i18n/navigation";
import {
  DATE_ONLY_FORMAT_OPTIONS,
  dateOnlyKey,
  parseCalendarDate,
  todayCalendarDate,
} from "@/lib/date";
import { cn } from "@/lib/utils";
import { matchesSearch } from "@/lib/normalize-search";
import {
  CalendarIcon,
  CreditCardIcon,
  LockIcon,
  ReceiptIcon,
} from "@phosphor-icons/react";
import { useFormatter, useTranslations } from "next-intl";
import { useMemo, useState } from "react";
import { PayInvoiceDialog } from "../[id]/_components/pay-invoice-dialog";
import {
  InvoiceFiltersDrawer,
  MobileInvoiceFiltersTrigger,
} from "./invoice-filters-drawer";
import { useInvoicesData } from "../_hooks/use-invoices-data";
import { getAccountColorClasses } from "../_lib/account-color";
import { getDueHint } from "../_lib/due-hint";
import {
  currentInvoicePeriod,
  invoicePeriodsEqual,
  shiftInvoicePeriod,
} from "../_lib/period";
import type {
  InvoiceAccountOption,
  InvoicePeriod,
  InvoiceRow,
  PayableAccountOption,
} from "../_types/types";
import type { InvoiceFilters } from "../actions";
import { getInvoiceColumns } from "./table/columns";
import { ListLoading } from "@/components/screen/list-loading";
import { InvoiceStatusBadge, invoiceStatusMessageKey } from "./invoice-status-badge";

const ALL_VALUE = "__all__";
type StatusFilter = InvoiceRow["displayStatus"] | "all";

// A payable invoice is one still owing money — CLOSED (never paid) or
// PARTIALLY_PAID (some real payment/credit already landed, balance
// remains). Payment isn't offered while still OPEN (accruing, not yet
// closed) or once fully PAID.
function canPayInvoice(status: InvoiceRow["displayStatus"]): boolean {
  return status === "CLOSED" || status === "PARTIALLY_PAID";
}

type InvoicesViewProps = {
  initialInvoices: InvoiceRow[];
  accounts: InvoiceAccountOption[];
  payableAccounts: PayableAccountOption[];
};

export function InvoicesView({
  initialInvoices,
  accounts,
  payableAccounts,
}: InvoicesViewProps) {
  const t = useTranslations("scrn-invoices");
  const format = useFormatter();
  const router = useRouter();

  // Period and filters live in the URL so a reload keeps them. page.tsx
  // seeds only the current month with no card, so a restored value makes
  // isDefaultFilters false and the view fetches on its own.
  const [initialPeriod] = useState(() => currentInvoicePeriod());
  const [period, setPeriod] = useUrlState<InvoicePeriod>("month", monthCodec, initialPeriod);
  const [accountId, setAccountId] = useUrlState("account", optionalStringCodec, undefined);
  const [statusFilter, setStatusFilter] = useUrlState<StatusFilter>(
    "status",
    enumCodec<StatusFilter>(INVOICE_STATUS_FILTERS),
    "all",
  );
  const [searchText, setSearchText] = useUrlState("q", stringCodec, "");
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [viewMode, setViewMode] = useUrlState("view", viewModeCodec, "cards");
  const [payingInvoice, setPayingInvoice] = useState<InvoiceRow | null>(null);

  function money(value: number) {
    return format.number(value, { style: "currency", currency: "BRL" });
  }

  // Status is deliberately NOT part of the server query — filtered
  // client-side below (same split as searchText) so the KPI cards can be
  // computed from the whole period+account set regardless of which
  // status tab is currently selected.
  const filters: InvoiceFilters = useMemo(
    () => ({ accountId, period }),
    [accountId, period],
  );
  const isDefaultFilters =
    !accountId && invoicePeriodsEqual(period, initialPeriod);

  const { invoices, isFetching, isLoading, invalidate } = useInvoicesData(
    filters,
    initialInvoices,
    isDefaultFilters,
  );

  const { toPay, toPayCount, open, partiallyPaid, partiallyPaidCount, paid, paidCount, total } =
    useMemo(() => {
      return invoices.reduce(
        (acc, invoice) => {
          acc.total += invoice.total;
          if (invoice.displayStatus === "CLOSED") {
            acc.toPay += invoice.total;
            acc.toPayCount += 1;
          } else if (invoice.displayStatus === "OPEN") {
            acc.open += invoice.total;
          } else if (invoice.displayStatus === "PARTIALLY_PAID") {
            acc.partiallyPaid += invoice.remainingDue;
            acc.partiallyPaidCount += 1;
          } else {
            acc.paid += invoice.total;
            acc.paidCount += 1;
          }
          return acc;
        },
        {
          toPay: 0,
          toPayCount: 0,
          open: 0,
          partiallyPaid: 0,
          partiallyPaidCount: 0,
          paid: 0,
          paidCount: 0,
          total: 0,
        },
      );
    }, [invoices]);

  const filteredInvoices = useMemo(() => {
    const query = searchText.trim().toLowerCase();
    return invoices.filter((invoice) => {
      if (statusFilter !== "all" && invoice.displayStatus !== statusFilter) {
        return false;
      }
      if (!query) return true;
      const matchesAccount = matchesSearch(invoice.account.name, query);
      const matchesAmount = money(invoice.total).toLowerCase().includes(query);
      return matchesAccount || matchesAmount;
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [invoices, statusFilter, searchText, format]);

  function formatPeriod(closingDate: Date, dueDate: Date) {
    return t("table.period", {
      closing: format.dateTime(closingDate, DATE_ONLY_FORMAT_OPTIONS),
      due: format.dateTime(dueDate, DATE_ONLY_FORMAT_OPTIONS),
    });
  }

  function statusLabel(value: InvoiceRow["displayStatus"]) {
    return t(`status.${invoiceStatusMessageKey(value)}`);
  }

  function handleOpen(row: InvoiceRow) {
    router.push(`/invoices/${row.id}`);
  }

  function handlePaid() {
    invalidate();
    setPayingInvoice(null);
  }

  const columns = useMemo(
    () =>
      getInvoiceColumns(
        {
          columns: {
            account: t("table.columns.account"),
            period: t("table.columns.period"),
            status: t("table.columns.status"),
            total: t("table.columns.total"),
            posted: t("table.columns.posted"),
          },
          statusLabel,
          open: t("table.open"),
        },
        money,
        formatPeriod,
        { onOpen: handleOpen },
      ),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [t, format],
  );

  const periodLabelDate = parseCalendarDate(
    `${period.year}-${String(period.month + 1).padStart(2, "0")}-01`,
  );
  const periodLabel = format.dateTime(periodLabelDate, {
    year: "numeric",
    month: "long",
  });

  const todayKey = todayCalendarDate();

  const emptyStateNode = isLoading ? (
    <ListLoading />
  ) : (
    <Empty className="border-none py-12">
      <EmptyHeader>
        <EmptyMedia variant="icon">
          <ReceiptIcon />
        </EmptyMedia>
        <EmptyTitle>{t("table.empty.title")}</EmptyTitle>
        <EmptyDescription>{t("table.empty.description")}</EmptyDescription>
      </EmptyHeader>
    </Empty>
  );

  const activeMobileFiltersCount =
    (accountId ? 1 : 0) + (statusFilter !== "all" ? 1 : 0);

  return (
    <div className="mx-auto flex max-w-350 flex-col gap-6">
      <PageHeader
        title={t("title")}
        subtitle={t("description")}
        badge={
          <Badge variant="secondary">
            {t("header.subtitle", { count: invoices.length })}
          </Badge>
        }
        titleAction={
          <MobileInvoiceFiltersTrigger
            activeCount={activeMobileFiltersCount}
            onClick={() => setFiltersOpen(true)}
          />
        }
        right={
          <PeriodStepper
            label={periodLabel}
            onPrevious={() =>
              setPeriod((current) => shiftInvoicePeriod(current, -1))
            }
            onNext={() =>
              setPeriod((current) => shiftInvoicePeriod(current, 1))
            }
            previousLabel={t("period.previous")}
            nextLabel={t("period.next")}
          />
        }
      />

      <KpiGrid>
        <KpiCard
          label={t("kpis.toPay")}
          value={money(toPay + partiallyPaid)}
          tone={toPay + partiallyPaid > 0 ? "warning" : "default"}
          subtitle={t("kpis.toPayLegend", {
            count: toPayCount + partiallyPaidCount,
          })}
        />
        <KpiCard
          label={t("kpis.open")}
          value={money(open)}
          subtitle={t("kpis.openLegend")}
        />
        <KpiCard
          label={t("kpis.paid")}
          value={money(paid)}
          tone="positive"
          subtitle={t("kpis.paidLegend", { count: paidCount })}
        />
        <KpiCard
          label={t("kpis.total")}
          value={money(total)}
          subtitle={t("kpis.totalLegend")}
        />
      </KpiGrid>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <SearchInput
          value={searchText}
          onChange={setSearchText}
          placeholder={t("search.placeholder")}
          clearLabel={t("search.clear")}
          isLoading={isFetching}
        />

        <div className="hidden flex-wrap items-center gap-3 sm:flex">
          <Select
            value={accountId ?? ALL_VALUE}
            onValueChange={(value) =>
              setAccountId(value === ALL_VALUE ? undefined : value)
            }>
            <SelectTrigger
              aria-label={t("filters.account")}
              className="h-11 w-full sm:h-9 sm:w-55"
            >
              <SelectValue placeholder={t("filters.account")} />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={ALL_VALUE}>
                {t("filters.allAccounts")}
              </SelectItem>
              {accounts.map((account) => (
                <SelectItem key={account.id} value={account.id}>
                  {account.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          <ToggleGroup
            type="single"
            variant="tabs"
            size="sm"
            aria-label={t("status.all")}
            value={statusFilter}
            onValueChange={(value) => {
              if (value) setStatusFilter(value as StatusFilter);
            }}
            className="w-full sm:w-auto"
          >
            <ToggleGroupItem value="all" className="h-11 grow sm:h-7 sm:grow-0">
              {t("status.all")}
            </ToggleGroupItem>
            <ToggleGroupItem value="CLOSED" className="h-11 grow sm:h-7 sm:grow-0">
              {t("status.closed")}
            </ToggleGroupItem>
            <ToggleGroupItem value="OPEN" className="h-11 grow sm:h-7 sm:grow-0">
              {t("status.open")}
            </ToggleGroupItem>
            <ToggleGroupItem value="PARTIALLY_PAID" className="h-11 grow sm:h-7 sm:grow-0">
              {t("status.partiallyPaid")}
            </ToggleGroupItem>
            <ToggleGroupItem value="PAID" className="h-11 grow sm:h-7 sm:grow-0">
              {t("status.paid")}
            </ToggleGroupItem>
          </ToggleGroup>

          <ViewModeToggle
            value={viewMode}
            onValueChange={setViewMode}
            cardsLabel={t("viewMode.grid")}
            listLabel={t("viewMode.table")}
          />
        </div>
      </div>

      <div
        aria-busy={isFetching}
        className={cn("transition-opacity", isFetching && "opacity-70")}
      >
      {filteredInvoices.length === 0 ? (
        <Card>{emptyStateNode}</Card>
      ) : viewMode === "list" ? (
        <>
          <div className="hidden min-[700px]:block">
            <DataTable
              columns={columns}
              data={filteredInvoices}
              emptyState={emptyStateNode}
              getRowId={(row) => row.id}
            />
          </div>
          <div className="grid grid-cols-1 gap-3 min-[700px]:hidden">
            {filteredInvoices.map((invoice) => {
              const canPay = canPayInvoice(invoice.displayStatus);
              return (
                <Card key={invoice.id} className="@container">
                  <CardHeader>
                    <CardTitle className="break-words text-base">
                      {invoice.account.name}
                    </CardTitle>
                    <CardAction>
                      <InvoiceStatusBadge
                        status={invoice.displayStatus}
                        label={statusLabel(invoice.displayStatus)}
                      />
                    </CardAction>
                  </CardHeader>
                  <CardContent className="flex flex-col gap-2">
                    <span
                      className={cn(
                        "font-heading text-2xl font-bold tabular-nums",
                        invoice.displayStatus === "PAID"
                          ? "text-positive"
                          : invoice.displayStatus === "OPEN"
                            ? "text-foreground"
                            : "text-negative",
                      )}
                    >
                      {money(
                        invoice.displayStatus === "PARTIALLY_PAID"
                          ? invoice.remainingDue
                          : invoice.total,
                      )}
                    </span>
                    {invoice.pendingCount > 0 ? (
                      <span className="text-xs text-muted-foreground">
                        {t("detail.summary.postedTotal")}{" "}
                        <span className="font-medium whitespace-nowrap tabular-nums text-foreground">
                          {money(invoice.postedTotal)}
                        </span>
                      </span>
                    ) : null}
                  </CardContent>
                  <CardFooter
                    className={cn(
                      "grid gap-2",
                      canPay ? "grid-cols-2" : "grid-cols-1",
                    )}
                  >
                    <Button asChild variant="outline" size="sm" className="h-11">
                      <Link href={`/invoices/${invoice.id}`}>
                        {t("card.viewItems")}
                      </Link>
                    </Button>
                    {canPay ? (
                      <Button
                        size="sm"
                        className="h-11"
                        onClick={() => setPayingInvoice(invoice)}
                      >
                        {t("card.pay")}
                      </Button>
                    ) : null}
                  </CardFooter>
                </Card>
              );
            })}
          </div>
        </>
      ) : (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {filteredInvoices.map((invoice) => {
            const color = getAccountColorClasses(invoice.accountId);
            const canPay = canPayInvoice(invoice.displayStatus);
            const dueHint = getDueHint(
              invoice.displayStatus,
              dateOnlyKey(invoice.closingDate),
              dateOnlyKey(invoice.dueDate),
              todayKey,
            );
            const dueHintText =
              dueHint.kind === "paid" && invoice.paidAt
                ? t("card.dueHint.paidOn", {
                    date: format.dateTime(
                      invoice.paidAt,
                      DATE_ONLY_FORMAT_OPTIONS,
                    ),
                  })
                : dueHint.kind === "closesToday"
                  ? t("card.dueHint.closesToday")
                  : dueHint.kind === "closesInDays"
                    ? t("card.dueHint.closesInDays", { days: dueHint.days })
                    : dueHint.kind === "dueToday"
                      ? t("card.dueHint.dueToday")
                      : dueHint.kind === "dueInDays"
                        ? t("card.dueHint.dueInDays", { days: dueHint.days })
                        : dueHint.kind === "overdueDays"
                          ? t("card.dueHint.overdueDays", {
                              days: dueHint.days,
                            })
                          : null;
            const dueHintClass =
              dueHint.kind === "dueToday" || dueHint.kind === "overdueDays"
                ? "text-negative"
                : "text-muted-foreground";

            return (
              <Card key={invoice.id} className="@container">
                <CardHeader>
                  <CardTitle className="flex min-w-0 items-center gap-3 text-base">
                    <span
                      aria-hidden="true"
                      className={cn(
                        "flex size-9 shrink-0 items-center justify-center rounded-xl",
                        color.bg,
                      )}>
                      <CreditCardIcon
                        weight="fill"
                        className={cn("size-5", color.icon)}
                      />
                    </span>
                    <span className="min-w-0 break-words">
                      {invoice.account.name}
                    </span>
                  </CardTitle>
                  <CardAction>
                    <InvoiceStatusBadge
                      status={invoice.displayStatus}
                      label={statusLabel(invoice.displayStatus)}
                    />
                  </CardAction>
                </CardHeader>
                <CardContent className="flex flex-col gap-3">
                  <div className="flex flex-col gap-1 rounded-xl bg-muted/50 p-3">
                    <span className="text-xs text-muted-foreground">
                      {invoice.displayStatus === "PARTIALLY_PAID"
                        ? t("detail.summary.remainingDue")
                        : t("card.valueLabel")}
                    </span>
                    <span
                      className={cn(
                        "font-heading text-2xl font-bold tracking-tight tabular-nums",
                        invoice.displayStatus === "PAID"
                          ? "text-positive"
                          : invoice.displayStatus === "OPEN"
                            ? "text-foreground"
                            : "text-negative",
                      )}
                    >
                      {money(
                        invoice.displayStatus === "PARTIALLY_PAID"
                          ? invoice.remainingDue
                          : invoice.total,
                      )}
                    </span>
                    {invoice.displayStatus === "PARTIALLY_PAID" &&
                    invoice.paidAmount != null &&
                    invoice.paidAmount > 0 ? (
                      <span className="text-xs font-medium text-positive tabular-nums">
                        {t("detail.summary.paidSoFar")} {money(invoice.paidAmount)} / {money(invoice.total)}
                      </span>
                    ) : null}
                    {invoice.pendingCount > 0 ? (
                      <span className="text-xs text-muted-foreground">
                        {t("detail.summary.postedTotal")}{" "}
                        <span className="font-medium whitespace-nowrap tabular-nums text-foreground">
                          {money(invoice.postedTotal)}
                        </span>
                      </span>
                    ) : null}
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                      <span className="flex items-center gap-1 text-muted-foreground">
                        <ReceiptIcon aria-hidden="true" className="size-3.5" />
                        {t("card.itemsCount", {
                          count: invoice.transactionCount,
                        })}
                      </span>
                      {dueHintText ? (
                        <span className={cn("font-medium", dueHintClass)}>
                          {dueHintText}
                        </span>
                      ) : null}
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <div className="flex flex-col gap-0.5 rounded-lg border border-border/80 p-2">
                      <span className="flex items-center gap-1 text-[11px] uppercase text-muted-foreground">
                        <LockIcon aria-hidden="true" className="size-3" />
                        {t("card.closing")}
                      </span>
                      <span className="text-sm font-medium tabular-nums">
                        {format.dateTime(
                          invoice.closingDate,
                          DATE_ONLY_FORMAT_OPTIONS,
                        )}
                      </span>
                    </div>
                    <div className="flex flex-col gap-0.5 rounded-lg border border-border/80 p-2">
                      <span className="flex items-center gap-1 text-[11px] uppercase text-muted-foreground">
                        <CalendarIcon aria-hidden="true" className="size-3" />
                        {t("card.due")}
                      </span>
                      <span className="text-sm font-medium tabular-nums">
                        {format.dateTime(
                          invoice.dueDate,
                          DATE_ONLY_FORMAT_OPTIONS,
                        )}
                      </span>
                    </div>
                  </div>
                </CardContent>
                <CardFooter
                  className={cn(
                    "grid gap-2",
                    canPay ? "grid-cols-2" : "grid-cols-1",
                  )}>
                  <Button asChild variant="outline" size="sm" className="h-11 sm:h-8">
                    <Link href={`/invoices/${invoice.id}`}>
                      {t("card.viewItems")}
                    </Link>
                  </Button>
                  {canPay ? (
                    <Button
                      size="sm"
                      className="h-11 sm:h-8"
                      onClick={() => setPayingInvoice(invoice)}
                    >
                      {t("card.pay")}
                    </Button>
                  ) : null}
                </CardFooter>
              </Card>
            );
          })}
        </div>
      )}
      </div>

      <InvoiceFiltersDrawer
        open={filtersOpen}
        onOpenChange={setFiltersOpen}
        accounts={accounts}
        accountId={accountId}
        onAccountChange={setAccountId}
        statusFilter={statusFilter}
        onStatusChange={setStatusFilter}
      />

      {payingInvoice ? (
        <PayInvoiceDialog
          open={payingInvoice !== null}
          onOpenChange={(open) => {
            if (!open) setPayingInvoice(null);
          }}
          invoiceId={payingInvoice.id}
          remainingDue={payingInvoice.remainingDue}
          accounts={payableAccounts}
          onPaid={handlePaid}
        />
      ) : null}
    </div>
  );
}
