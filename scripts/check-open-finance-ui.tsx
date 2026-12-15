import "dotenv/config";
import assert from "node:assert/strict";
import type { ReactNode } from "react";
import { renderToString } from "react-dom/server";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { NextIntlClientProvider } from "next-intl";
import { AppRouterContext } from "next/dist/shared/lib/app-router-context.shared-runtime";
import common from "../src/messages/pt-BR/common.json";
import messages from "../src/messages/pt-BR/scrn-open-finance.json";
import { ReviewForm } from "../src/app/[locale]/(app)/open-finance/_components/review-form";
import { TransactionTable } from "../src/app/[locale]/(app)/open-finance/_components/transaction-table";
import { OpenFinanceView } from "../src/app/[locale]/(app)/open-finance/_components/open-finance-view";
import { MappingForm } from "../src/app/[locale]/(app)/open-finance/_components/mapping-form";
import { todayCalendarDate } from "../src/lib/date";
import { importMonths } from "../src/lib/open-finance/months";
import type { Overview, ReviewFormProps } from "../src/app/[locale]/(app)/open-finance/_types/types";

// Render the actual controls with synthetic cached data, without a browser
// session, provider requests or database reads/writes. Mutations must never
// fire while presenting a preview or rendering an editor.
const source = { id: "fixture-source", name: "Fixture bank", type: "BANK", currency: "BRL", accountId: "fixture-account", cardId: null, fromDate: "2026-10-01", hasImports: false };
const row = { id: "00000000-0000-4000-8000-000000000002", description: "Bank fixture original", date: "2026-10-28", amount: "-19.99", status: "POSTED" as const, payment: false };
const props: ReviewFormProps = {
  source, row, remaining: 2, onClose() {}, onProcessed() {},
  review: {
    description: row.description,
    amount: row.amount,
    date: row.date,
    matches: [],
    // A transaction entered by hand with another date: offered for manual linking.
    candidates: [{ id: "manual-2", description: "Manual entry on purchase date", date: "2026-10-27", amount: "-19.99" }],
    linkWindowDays: 45,
    categories: [{ id: "cat-1", name: "Alimentação", type: "EXPENSE" }],
    people: [
      { id: "person-1", name: "Eu", isSelf: true },
      { id: "person-2", name: "Mãe", isSelf: false },
    ],
    defaultPersonId: "person-1",
    paymentMethod: "PIX",
    destination: "Fixture destination",
    cardName: "",
    installmentNumber: null,
    installmentCount: null,
    destinationSelection: { accountId: "fixture-account", cardId: "", fromDate: "2026-10-01" },
    credit: false,
    pending: false,
    payment: false,
    closingDate: "",
    dueDate: "",
  },
};
const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const month = importMonths(source.fromDate, todayCalendarDate(), source.type)[0];
const existingRow = { ...row, id: "00000000-0000-4000-8000-000000000003", description: "Bank fixture already entered", existing: { id: "manual-1", description: "Manual fixture entry" } };
queryClient.setQueryData(["open-finance-transactions", source.id, month, null], { error: null, data: { rows: [row, existingRow], next: null } });
const router = { back() {}, forward() {}, refresh() {}, push() {}, replace() {}, prefetch: async () => {}, hmrRefresh() {} };
const overview: Overview = {
  configured: true,
  accounts: [{ id: "fixture-account", name: "Visible fi-sync destination", type: "CHECKING", currency: "BRL", cards: [] }],
  categories: [{ id: "cat-1", name: "Alimentação", type: "EXPENSE" }],
  people: [
    { id: "person-1", name: "Eu", isSelf: true },
    { id: "person-2", name: "Mãe", isSelf: false },
  ],
  defaultPersonId: "person-1",
  connections: [{ id: "active", label: "Connected institution", active: true, sources: [source] }, { id: "inactive", label: "Old disabled institution", active: false, sources: [] }],
};
function render(content: ReactNode) { return renderToString(
  <AppRouterContext.Provider value={router}>
    <NextIntlClientProvider locale="pt-BR" timeZone="America/Sao_Paulo" messages={{ common, "scrn-open-finance": messages }}>
      <QueryClientProvider client={queryClient}>
        {content}
      </QueryClientProvider>
    </NextIntlClientProvider>
  </AppRouterContext.Provider>,
); }
const html = render(<><TransactionTable source={source} /><ReviewForm {...props} /><OpenFinanceView overview={overview} /><MappingForm source={source} accounts={overview.accounts} onReady={() => {}} /></>);
for (const key of ["description", "date", "type", "amount", "category", "paymentMethod", "person"] as const) {
  assert.ok(html.includes(messages.fields[key].label), `Missing translated review control: ${key}`);
}
assert.ok(html.includes(messages.splits.toggleLabel));
assert.ok(html.includes(messages.splits.newPerson));
assert.ok(html.includes(messages.tabs.months.label));
assert.ok(html.includes(messages.cards.summary.income));
assert.ok(html.includes("2 a importar"));
assert.ok(html.includes("Já lançado: Manual fixture entry"));
assert.ok(html.includes(messages.table.menu.markExisting));
assert.ok(!html.includes("Marcar Bank fixture original como já lançado"));
// The floating selection bar only appears once something is selected.
assert.ok(!html.includes(messages.table.selection.total));
assert.ok(html.includes(messages.filters.search));
// The source picker opens on the only ready source; its grouped list stays closed.
assert.ok(html.includes(messages.cards.source.picker));
assert.ok(html.includes("Fixture bank"));
assert.match(html, /Salvando em <b[^>]*>Visible fi-sync destination<\/b>/);
assert.ok(!html.includes(messages.cards.source.search));
assert.ok(html.includes(messages.buttons.saveNext));
assert.ok(html.includes(messages.buttons.close));
assert.ok(html.includes(messages.dialog.create.original));
assert.ok(html.includes("Bank fixture original"));
assert.ok(html.includes('value="19,99"'));
assert.ok(html.includes('value="2026-10-28"'));
// The review offers linking to an existing transaction even without an exact match.
assert.ok(html.includes(messages.fields.existing.label));
assert.ok(html.includes("até 45 dias antes ou depois"));
assert.ok(html.includes('role="checkbox"'));
assert.ok(!html.includes("MISSING_MESSAGE"));
assert.ok(html.includes(messages.tabs.manage));
assert.ok(html.includes(messages.cards.mapping.edit));
assert.ok(html.includes("Visible fi-sync destination"));
assert.ok(html.includes(messages.cards.mapping.clear));
assert.ok(!html.includes("Old disabled institution"));
const mappedPage = render(<OpenFinanceView overview={overview} />);
assert.ok(mappedPage.includes("Visible fi-sync destination"));
assert.ok(mappedPage.includes("Bank fixture original"));
// Only the row with a matching manual entry offers the quick action (table + mobile list).
assert.equal(mappedPage.split("Marcar Bank fixture already entered como já lançado").length - 1, 2);
assert.ok(!mappedPage.includes(messages.buttons.saveMapping));
// Bank management lives in a closed sheet: nothing of it renders up front.
assert.ok(!mappedPage.includes(messages.cards.management.title));
assert.ok(!mappedPage.includes(messages.steps.connect));
const unmappedOverview = { ...overview, connections: [{ ...overview.connections[0], sources: [{ ...source, accountId: null, fromDate: null }] }] };
queryClient.setQueryData(["open-finance-overview"], unmappedOverview);
const unmappedPage = render(<OpenFinanceView overview={unmappedOverview} />);
assert.ok(unmappedPage.includes(messages.buttons.saveMapping));
assert.ok(!unmappedPage.includes("Bank fixture original"));
assert.ok(!unmappedPage.includes(messages.cards.summary.income));
assert.ok(unmappedPage.includes(messages.steps.connect));
assert.equal(queryClient.isMutating(), 0);
queryClient.clear();
console.log("UI render checks passed: selection, editable translated fields, bank reference, exact amount/date defaults and no writes while previewing.");
