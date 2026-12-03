import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import { dateOnlyKey, todayCalendarDate } from "@/lib/date";
import {
  createLoan,
  deleteLoan,
  getLoanDetail,
  getLoanFormOptions,
  listLoans,
  registerLoanPayment,
  settleRemainingLoanInstallments,
  undoLoanPayment,
  updateLoan,
} from "@/app/[locale]/(app)/loans/actions";
import { actionResult, amountSchema, dateSchema, json, readResult, toolError } from "../shared";

// The loans screen: a loan tied to a person, repaid in fixed monthly
// installments; each payment becomes a real transaction on an account.

const paymentShape = {
  accountId: z.string().describe("Account the payment goes through (get_loan_options)."),
  paidAt: dateSchema.optional().describe("Defaults to today."),
  paidAmount: amountSchema.describe("Amount actually paid (may differ: interest or discount)."),
};

export function registerLoanTools(server: McpServer) {
  server.registerTool(
    "get_loan_options",
    {
      title: "Loans: people and accounts",
      description: "People a loan can be tied to and accounts payments can go through.",
      annotations: { readOnlyHint: true },
    },
    async () => json(await getLoanFormOptions()),
  );

  server.registerTool(
    "list_loans",
    {
      title: "Loans",
      description:
        "Every loan with installment amount and count, paid and remaining totals, next due date and status (ON_TRACK, OVERDUE, SETTLED).",
      inputSchema: { personId: z.string().optional() },
      annotations: { readOnlyHint: true },
    },
    async ({ personId }) => json(await listLoans({ personId })),
  );

  server.registerTool(
    "get_loan",
    {
      title: "Loan detail",
      description: "One loan with every installment (id, due date, amount, paid or pending).",
      inputSchema: { id: z.string() },
      annotations: { readOnlyHint: true },
    },
    async ({ id }) => readResult(await getLoanDetail(id)),
  );

  server.registerTool(
    "create_loan",
    {
      title: "Create a loan",
      description:
        "Creates a loan with N monthly installments of the same amount, the first due on dueDate. Optionally records the money received when it started (receivedAmount + receivedAccountId). Confirm with the user before calling.",
      inputSchema: {
        personId: z.string(),
        description: z.string().min(1),
        installmentAmount: amountSchema,
        installments: z.number().int().min(1).max(60),
        dueDate: dateSchema.describe("First installment's due date."),
        receivedAmount: amountSchema.optional(),
        receivedAccountId: z.string().optional(),
        skipPastInstallments: z
          .boolean()
          .optional()
          .describe("When dueDate is in the past, only create installments not yet due."),
      },
    },
    async (input) =>
      actionResult(
        await createLoan(
          {
            personId: input.personId,
            description: input.description,
            installmentAmount: input.installmentAmount,
            installments: String(input.installments),
            dueDate: input.dueDate,
            receivedAmount: input.receivedAmount ?? "",
            receivedAccountId: input.receivedAccountId ?? "",
          },
          { skipPastInstallments: input.skipPastInstallments },
        ),
      ),
  );

  server.registerTool(
    "update_loan",
    {
      title: "Edit a loan",
      description:
        "Changes only the fields sent. Once some installment is paid, only the person and the remaining schedule's date can change; a fully paid loan can't be edited. Confirm with the user before calling.",
      inputSchema: {
        id: z.string(),
        personId: z.string().optional(),
        description: z.string().min(1).optional(),
        installmentAmount: amountSchema.optional(),
        installments: z.number().int().min(1).max(60).optional(),
        dueDate: dateSchema.optional().describe("Next pending installment's due date."),
        skipPastInstallments: z.boolean().optional(),
      },
    },
    async ({ id, skipPastInstallments, ...patch }) => {
      const row = (await listLoans()).find((loan) => loan.id === id);
      if (!row) return toolError("Not found");
      return actionResult(
        await updateLoan(
          id,
          {
            personId: patch.personId ?? row.personId,
            description: patch.description ?? row.description,
            installmentAmount: patch.installmentAmount ?? row.installmentAmount.toFixed(2),
            installments: String(patch.installments ?? row.installmentCount),
            dueDate: patch.dueDate ?? dateOnlyKey(row.nextDueDate ?? row.dueDate),
            receivedAmount: "",
            receivedAccountId: "",
          },
          { skipPastInstallments },
        ),
      );
    },
  );

  server.registerTool(
    "delete_loan",
    {
      title: "Delete a loan",
      description:
        "Deletes a loan that has no paid installment (the app refuses otherwise). Always confirm with the user before calling.",
      inputSchema: { id: z.string() },
      annotations: { destructiveHint: true },
    },
    async ({ id }) => actionResult(await deleteLoan(id)),
  );

  server.registerTool(
    "pay_loan_installment",
    {
      title: "Pay a loan installment",
      description:
        "Registers the payment of one installment (installment id from get_loan), creating the transaction on the account. Confirm with the user before calling.",
      inputSchema: { installmentId: z.string(), ...paymentShape },
    },
    async ({ installmentId, accountId, paidAt, paidAmount }) =>
      actionResult(
        await registerLoanPayment(installmentId, {
          accountId,
          paidAt: paidAt ?? todayCalendarDate(),
          paidAmount,
        }),
      ),
  );

  server.registerTool(
    "settle_loan",
    {
      title: "Pay off all remaining installments",
      description:
        "Pays every remaining installment of a loan at once (early settlement), the amount split across them. Confirm with the user before calling.",
      inputSchema: { loanId: z.string(), ...paymentShape },
    },
    async ({ loanId, accountId, paidAt, paidAmount }) =>
      actionResult(
        await settleRemainingLoanInstallments(loanId, {
          accountId,
          paidAt: paidAt ?? todayCalendarDate(),
          paidAmount,
        }),
      ),
  );

  server.registerTool(
    "undo_loan_payment",
    {
      title: "Undo an installment payment",
      description:
        "Reverts one paid installment to pending, deleting its payment transaction. Confirm with the user before calling.",
      inputSchema: { installmentId: z.string() },
      annotations: { destructiveHint: true },
    },
    async ({ installmentId }) => actionResult(await undoLoanPayment(installmentId)),
  );
}
