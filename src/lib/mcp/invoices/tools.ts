import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import {
  getInvoiceDetail,
  getInvoicePeopleOwed,
  getPayableAccounts,
  listInvoices,
  payInvoice,
  updateInvoicePaymentDate,
} from "@/app/[locale]/(app)/invoices/actions";
import {
  actionResult,
  amountSchema,
  dateSchema,
  json,
  monthSchema,
  monthToPeriod,
  readResult,
} from "../shared";

// The invoices ("faturas") screen: each credit card's monthly statement,
// what's paid and what's left, and paying it from a bank account.
export function registerInvoiceTools(server: McpServer) {
  server.registerTool(
    "list_invoices",
    {
      title: "Credit-card invoices",
      description:
        "Invoices of active credit cards (disabled cards are left out) with total, paid and remaining amounts and status (OPEN, CLOSED, PARTIALLY_PAID, PAID).",
      inputSchema: {
        accountId: z.string().optional().describe("One credit-card account; omit for every card."),
        status: z.enum(["all", "OPEN", "CLOSED", "PARTIALLY_PAID", "PAID"]).optional(),
        month: monthSchema
          .optional()
          .describe("Only invoices closing in this month. Omit for every invoice."),
      },
      annotations: { readOnlyHint: true },
    },
    async ({ accountId, status, month }) =>
      json(
        await listInvoices({
          accountId,
          status,
          period: month ? monthToPeriod(month) : undefined,
        }),
      ),
  );

  server.registerTool(
    "get_invoice",
    {
      title: "Invoice detail",
      description: "One invoice: its purchases, payments, credits and how much each person owes.",
      inputSchema: { id: z.string() },
      annotations: { readOnlyHint: true },
    },
    async ({ id }) => readResult(await getInvoiceDetail(id)),
  );

  server.registerTool(
    "get_invoice_people_owed",
    {
      title: "Who owes what on an invoice",
      description:
        "How much of an invoice's remaining amount each person still owes. Use it to build `allocations` for a partial pay_invoice.",
      inputSchema: { id: z.string() },
      annotations: { readOnlyHint: true },
    },
    async ({ id }) => readResult(await getInvoicePeopleOwed(id)),
  );

  server.registerTool(
    "get_payable_accounts",
    {
      title: "Accounts an invoice can be paid from",
      description: "Bank and cash accounts that can pay an invoice, with their balances.",
      annotations: { readOnlyHint: true },
    },
    async () => json(await getPayableAccounts()),
  );

  server.registerTool(
    "pay_invoice",
    {
      title: "Pay an invoice",
      description:
        "Records a payment of an invoice from a bank/cash account (creates the matching expense on that account). Paying exactly the remaining amount needs no allocations; any other amount needs `allocations` saying which people's share it covers (see get_invoice_people_owed). Confirm amount, account and date with the user before calling.",
      inputSchema: {
        id: z.string().describe("Invoice id."),
        paidAmount: amountSchema,
        accountId: z.string().describe("Account the money leaves from (get_payable_accounts)."),
        paidAt: dateSchema,
        allocations: z
          .array(z.object({ personId: z.string(), amount: amountSchema }))
          .optional(),
      },
    },
    async ({ id, paidAmount, accountId, paidAt, allocations }) =>
      actionResult(
        await payInvoice(id, { paidAmount, accountId, paidAt, allocations: allocations ?? [] }),
      ),
  );

  server.registerTool(
    "update_invoice_payment_date",
    {
      title: "Change an invoice payment's date",
      description: "Changes the date of an invoice payment already recorded (payment id from get_invoice).",
      inputSchema: { paymentId: z.string(), paidAt: dateSchema },
    },
    async ({ paymentId, paidAt }) => actionResult(await updateInvoicePaymentDate(paymentId, paidAt)),
  );
}
