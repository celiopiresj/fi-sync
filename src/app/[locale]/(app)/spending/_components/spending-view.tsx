"use client";

import { createElement, useMemo, useState } from "react";
import { useFormatter, useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { CaretRightIcon, ChartBarIcon } from "@phosphor-icons/react";
import { PageHeader, PeriodStepper } from "@/components/screen/page-header";
import { KpiCard, KpiGrid } from "@/components/screen/kpi-card";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";
import { cn } from "@/lib/utils";
import { APP_TIME_ZONE, parseCalendarDate } from "@/lib/date";
import { resolveCategoryIcon } from "@/lib/category-icons";
import { resolveCategoryColorClasses } from "@/lib/category-color";
import {
  currentPeriod,
  periodRange,
  periodsEqual,
  shiftPeriod,
  type Period,
} from "../../transactions/_lib/period";
import { accountIdForKind } from "../../transactions/_lib/account-kind";
import { useSpendingData } from "../_hooks/use-spending-data";
import {
  enumCodec,
  monthCodec,
  optionalStringCodec,
  useUrlState,
} from "@/hooks/use-url-state";
import type { AccountKind, CategoryBreakdown, PersonOption } from "../_types/types";

type SpendingViewProps = {
  initialBreakdown: CategoryBreakdown;
  people: PersonOption[];
};

const INITIAL_ACCOUNT_KIND: AccountKind = "debit";
const ALL_PEOPLE_VALUE = "__all__";

export function SpendingView({ initialBreakdown, people }: SpendingViewProps) {
  const t = useTranslations("scrn-spending");
  const format = useFormatter();

  // Kept in the URL so a reload keeps them; page.tsx seeds only the
  // defaults, so a restored value just makes the view fetch on its own
  // (isDefaultFilters below).
  const [initialPeriod] = useState(() => currentPeriod());
  const [period, setPeriod] = useUrlState<Period>("month", monthCodec, initialPeriod);
  const [accountKind, setAccountKind] = useUrlState<AccountKind>(
    "kind",
    enumCodec<AccountKind>(["debit", "credit"]),
    INITIAL_ACCOUNT_KIND,
  );
  const [personId, setPersonId] = useUrlState("person", optionalStringCodec, undefined);

  const { from, to } = useMemo(() => periodRange(period), [period]);
  const accountId = accountIdForKind(accountKind);

  const isDefaultFilters =
    periodsEqual(period, initialPeriod) &&
    accountKind === INITIAL_ACCOUNT_KIND &&
    personId === undefined;

  const { breakdown } = useSpendingData({
    from,
    to,
    accountId,
    accountKind,
    personId,
    initialBreakdown,
    useInitialData: isDefaultFilters,
  });

  const periodStartDate = useMemo(() => parseCalendarDate(from), [from]);
  const periodLabel = format.dateTime(periodStartDate, {
    month: "long",
    year: "numeric",
    timeZone: APP_TIME_ZONE,
  });

  const items = breakdown?.items ?? [];
  const totalExpenses = breakdown?.totalExpenses ?? 0;

  function money(value: number) {
    return format.number(value, { style: "currency", currency: "BRL" });
  }

  return (
    <div className="mx-auto flex max-w-350 flex-col gap-6">
      <PageHeader title={t("title")} subtitle={t("description")} />

      <div className="flex flex-wrap items-center justify-between gap-3">
        <PeriodStepper
          label={periodLabel}
          onPrevious={() => setPeriod((current) => shiftPeriod(current, -1))}
          onNext={() => setPeriod((current) => shiftPeriod(current, 1))}
          previousLabel={t("period.previous")}
          nextLabel={t("period.next")}
        />
        <div className="flex flex-wrap items-center gap-3">
          <Select
            value={personId ?? ALL_PEOPLE_VALUE}
            onValueChange={(value) =>
              setPersonId(value === ALL_PEOPLE_VALUE ? undefined : value)
            }
          >
            <SelectTrigger className="w-45">
              <SelectValue placeholder={t("filters.person")} />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={ALL_PEOPLE_VALUE}>{t("filters.allPeople")}</SelectItem>
              {people.map((person) => (
                <SelectItem key={person.id} value={person.id}>
                  {person.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <ToggleGroup
            type="single"
            variant="tabs"
            value={accountKind}
            onValueChange={(value) => {
              if (value) setAccountKind(value as AccountKind);
            }}
          >
            <ToggleGroupItem value="debit">{t("tabs.debit")}</ToggleGroupItem>
            <ToggleGroupItem value="credit">{t("tabs.credit")}</ToggleGroupItem>
          </ToggleGroup>
        </div>
      </div>

      <KpiGrid columns={2}>
        <KpiCard label={t("kpis.total")} value={money(totalExpenses)} tone="negative" />
        <KpiCard label={t("kpis.categoriesCount")} value={items.length} />
      </KpiGrid>

      {items.length === 0 ? (
        <Empty className="rounded-md border border-dashed border-border py-12">
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <ChartBarIcon />
            </EmptyMedia>
            <EmptyTitle>{t("empty.title")}</EmptyTitle>
            <EmptyDescription>{t("empty.description")}</EmptyDescription>
          </EmptyHeader>
        </Empty>
      ) : (
        <div className="rounded-md border border-border">
          <div className="divide-y divide-border">
            {items.map((item) => (
              <CategoryRow
                key={item.id}
                item={item}
                share={totalExpenses > 0 ? item.total / totalExpenses : 0}
                month={from.slice(0, 7)}
                accountId={accountId}
                personId={personId}
                money={money}
              />
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

function CategoryRow({
  item,
  share,
  month,
  accountId,
  personId,
  money,
}: {
  item: CategoryBreakdown["items"][number];
  share: number;
  month: string;
  accountId: string;
  personId: string | undefined;
  money: (value: number) => string;
}) {
  const t = useTranslations("scrn-spending");
  const format = useFormatter();
  const color = resolveCategoryColorClasses(item.colorStyle);
  const Icon = resolveCategoryIcon(item.icon);

  // The synthetic "uncategorized" bucket has no real Category to filter
  // transactions by — same reasoning as the account detail screen's own
  // unattributed row (accounts/[id]/_components/account-detail-view.tsx):
  // no link target, so it renders as plain text instead.
  const isUncategorized = item.id === "uncategorized";

  const content = (
    <>
      <span
        className={cn(
          "flex size-9 shrink-0 items-center justify-center rounded-xl",
          color.badge,
        )}
      >
        {createElement(Icon, { className: "size-4.5", "aria-hidden": true })}
      </span>
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <div className="flex flex-wrap items-baseline justify-between gap-x-2 gap-y-0.5">
          <span className="min-w-0 break-words text-sm font-medium">{item.name}</span>
          <span className="shrink-0 whitespace-nowrap text-sm font-semibold tabular-nums">
            {money(item.total)}
          </span>
        </div>
        <div className="flex items-center gap-2">
          <div className="h-1.5 min-w-0 flex-1 overflow-hidden rounded-full bg-muted">
            <div
              className={cn("h-full rounded-full", color.bar)}
              style={{ width: `${share * 100}%` }}
            />
          </div>
          <span className="shrink-0 text-xs tabular-nums text-muted-foreground">
            {format.number(share, { style: "percent", maximumFractionDigits: 0 })}
          </span>
        </div>
        <span className="text-xs text-muted-foreground">
          {t("transactionsCount", { count: item.transactionsCount })}
        </span>
      </div>
    </>
  );

  if (isUncategorized) {
    return <div className="flex items-center gap-3 px-3 py-3">{content}</div>;
  }

  return (
    <Link
      href={{
        pathname: "/transactions",
        query: {
          month,
          category: item.id,
          account: accountId,
          ...(personId ? { person: personId } : {}),
        },
      }}
      aria-label={t("viewTransactions", { name: item.name })}
      className="flex items-center gap-3 px-3 py-3 transition-colors hover:bg-accent/50"
    >
      {content}
      <CaretRightIcon className="size-4 shrink-0 text-muted-foreground" />
    </Link>
  );
}
