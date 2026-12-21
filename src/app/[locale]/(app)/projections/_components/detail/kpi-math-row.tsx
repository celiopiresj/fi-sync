"use client";

import { useFormatter, useTranslations } from "next-intl";
import { cn } from "@/lib/utils";

type KpiMathRowProps = {
  initialBalance: number;
  totalReceitas: number;
  totalCartoes: number;
  totalContas: number;
  totalContasFixas?: number;
  totalOutrosGastos?: number;
  totalSaidas: number;
  saldoFinal: number;
  deficitMensal: number;
  startDateLabel: string;
  topIncomes?: Array<{ name: string; share: number; dateLabel: string }>;
};

export function KpiMathRow({
  initialBalance,
  totalReceitas,
  totalCartoes,
  totalContas,
  totalContasFixas,
  totalOutrosGastos,
  totalSaidas,
  saldoFinal,
  deficitMensal,
  startDateLabel,
  topIncomes,
}: KpiMathRowProps) {
  const t = useTranslations("scrn-projections.detail.math");
  const format = useFormatter();

  function money(value: number, showSign = false) {
    const formatted = format.number(Math.abs(value), {
      style: "currency",
      currency: "BRL",
    });
    if (value < 0) return `-${formatted}`;
    if (showSign && value > 0) return `+${formatted}`;
    return formatted;
  }

  const isInitialNegative = initialBalance < 0;
  const isFinalNegative = saldoFinal < 0;
  const isMonthNegative = deficitMensal < 0;

  const cardsShare =
    totalSaidas > 0 ? ((totalCartoes / totalSaidas) * 100).toFixed(1) : "0";
  const fixedExpenses = totalContasFixas ?? totalContas;
  const billsShare =
    totalSaidas > 0 ? ((fixedExpenses / totalSaidas) * 100).toFixed(1) : "0";
  const otherExpenses = totalOutrosGastos ?? 0;
  const otherShare =
    totalSaidas > 0 && otherExpenses > 0
      ? ((otherExpenses / totalSaidas) * 100).toFixed(1)
      : "0";

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4 relative">
      {/* 1. Saldo Anterior */}
      <div className="bg-card rounded-2xl p-5 border border-border/90 shadow-2xs flex flex-col justify-between relative group z-30">
        <div>
          <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            {t("step1")}
          </span>
        </div>
        <div className="my-3">
          <div className="text-2xl font-bold whitespace-nowrap tracking-tight text-foreground tabular-nums">
            {money(initialBalance)}
          </div>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-0.5 border-t border-border pt-3 text-xs text-muted-foreground">
          <span>Início em {startDateLabel}</span>
          <span className={cn("font-medium", isInitialNegative ? "text-warning" : "text-positive")}>
            {isInitialNegative ? t("initialNegative") : t("initialPositive")}
          </span>
        </div>
        <div className="hidden xl:flex absolute -right-3.5 top-1/2 -translate-y-1/2 z-40 w-7 h-7 rounded-full bg-card border border-border shadow-xs items-center justify-center text-muted-foreground font-bold text-sm">
          +
        </div>
      </div>

      {/* 2. Receitas Previstas */}
      <div className="bg-card rounded-2xl p-5 border border-border/90 shadow-2xs flex flex-col justify-between relative z-20">
        <div>
          <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            {t("step2")}
          </span>
        </div>
        <div className="my-3">
          <div className="text-2xl font-bold whitespace-nowrap tracking-tight text-positive tabular-nums">
            {money(totalReceitas, true)}
          </div>
        </div>
        <div className="space-y-1.5 border-t border-border pt-2">
          <div className="flex h-1.5 w-full overflow-hidden rounded-full bg-muted">
            {topIncomes && topIncomes.length > 0 ? (
              <>
                <div
                  className="h-full bg-positive transition-all duration-300"
                  style={{ width: `${topIncomes[0]?.share ?? 100}%` }}
                />
                {topIncomes[1] && (
                  <div
                    className="h-full bg-chart-2 transition-all duration-300"
                    style={{ width: `${topIncomes[1].share}%` }}
                  />
                )}
              </>
            ) : (
              <div className="h-full w-full bg-muted" />
            )}
          </div>
          <div className="flex flex-wrap justify-between gap-x-2 gap-y-0.5 text-[11px] text-muted-foreground tabular-nums">
            {topIncomes && topIncomes.length > 0 ? (
              <>
                <span>
                  {topIncomes[0]?.share}% {topIncomes[0]?.name}
                  {topIncomes[0]?.dateLabel ? ` (${topIncomes[0].dateLabel})` : ""}
                </span>
                {topIncomes[1] && (
                  <span>
                    {topIncomes[1]?.share}% {topIncomes[1]?.name}
                    {topIncomes[1]?.dateLabel ? ` (${topIncomes[1].dateLabel})` : ""}
                  </span>
                )}
              </>
            ) : (
              <span>Sem receitas previstas no mês</span>
            )}
          </div>
        </div>
        <div className="hidden xl:flex absolute -right-3.5 top-1/2 -translate-y-1/2 z-40 w-7 h-7 rounded-full bg-card border border-border shadow-xs items-center justify-center text-muted-foreground font-bold text-sm">
          −
        </div>
      </div>

      {/* 3. Total de Saídas */}
      <div className="bg-card rounded-2xl p-5 border border-border/90 shadow-2xs flex flex-col justify-between relative z-10">
        <div>
          <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            {t("step3")}
          </span>
        </div>
        <div className="my-3">
          <div className="text-2xl font-bold whitespace-nowrap tracking-tight text-negative tabular-nums">
            {money(-totalSaidas)}
          </div>
        </div>
        <div className="space-y-1.5 border-t border-border pt-2">
          <div className="flex h-1.5 w-full overflow-hidden rounded-full bg-muted">
            <div
              className="h-full bg-negative transition-all duration-300"
              style={{ width: `${cardsShare}%` }}
            />
            <div
              className="h-full bg-warning transition-all duration-300"
              style={{ width: `${billsShare}%` }}
            />
            {Number(otherShare) > 0 && (
              <div
                className="h-full bg-muted-foreground/50 transition-all duration-300"
                style={{ width: `${otherShare}%` }}
              />
            )}
          </div>
          <div className="flex flex-wrap justify-between gap-x-2 gap-y-0.5 text-[11px] text-muted-foreground tabular-nums">
            <span className="flex items-center gap-1 whitespace-nowrap">
              <span className="inline-block size-2 rounded-full bg-negative" aria-hidden="true" />
              {cardsShare}% Cartões
            </span>
            <span className="flex items-center gap-1 whitespace-nowrap">
              <span className="inline-block size-2 rounded-full bg-warning" aria-hidden="true" />
              {billsShare}% Fixas
            </span>
            {Number(otherShare) > 0 && (
              <span className="flex items-center gap-1 whitespace-nowrap">
                <span className="inline-block size-2 rounded-full bg-muted-foreground/50" aria-hidden="true" />
                {otherShare}% Outros
              </span>
            )}
          </div>
        </div>
        <div className="absolute top-1/2 -right-3.5 z-40 hidden size-7 -translate-y-1/2 items-center justify-center rounded-full bg-foreground text-sm font-bold text-background shadow-xs xl:flex">
          =
        </div>
      </div>

      {/* 4. Saldo Final Previsto */}
      <div
        className={cn(
          "relative z-0 flex flex-col justify-between rounded-2xl border p-5 shadow-xs transition-colors",
          isFinalNegative
            ? "border-negative/30 bg-negative/5"
            : "border-positive/30 bg-card",
        )}
      >
        <div>
          <span
            className={cn(
              "text-xs font-bold uppercase tracking-wider",
              isFinalNegative ? "text-negative" : "text-positive",
            )}
          >
            {t("step4")}
          </span>
        </div>
        <div className="my-3">
          <div
            className={cn(
              "text-2xl font-extrabold whitespace-nowrap tracking-tight tabular-nums",
              isFinalNegative ? "text-negative" : "text-positive",
            )}
          >
            {money(saldoFinal)}
          </div>
        </div>
        <div
          className={cn(
            "flex flex-wrap items-center justify-between gap-x-2 gap-y-0.5 border-t pt-3 text-xs",
            isFinalNegative ? "border-negative/25" : "border-positive/25",
          )}
        >
          <span
            className={cn(
              "min-w-0 break-words font-medium",
              isMonthNegative ? "text-negative" : "text-positive",
            )}
          >
            {t("monthDiff", { amount: money(deficitMensal, true) })}
          </span>
          <span
            className={cn(
              "shrink-0 text-[11px] font-medium whitespace-nowrap",
              isFinalNegative ? "text-negative" : "text-positive",
            )}
          >
            {isFinalNegative ? "Déficit acumulado" : "Saldo positivo"}
          </span>
        </div>
      </div>
    </div>
  );
}
