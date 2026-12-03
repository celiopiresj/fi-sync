import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import { dateOnlyKey, todayCalendarDate } from "@/lib/date";
import {
  advanceRecurrenceOccurrence,
  createCreditRecurrence,
  createDebitRecurrence,
  deleteRecurrence,
  extendRecurrenceGeneration,
  listRecurrences,
  updateCreditRecurrence,
  updateDebitRecurrence,
} from "@/app/[locale]/(app)/recurrences/actions";
import {
  ALL_CARDS_ACCOUNT_FILTER,
  ALL_NON_CARD_ACCOUNTS_FILTER,
} from "@/app/[locale]/(app)/recurrences/_constants/constants";
import { getTransactionFormOptions } from "@/app/[locale]/(app)/transactions/actions";
import {
  actionResult,
  amountSchema,
  dateSchema,
  json,
  paymentMethodSchema,
  splitsSchema,
  toolError,
} from "../shared";

// The recurrences screen: repeating incomes/expenses (rent, salary,
// subscriptions) on a bank account or a credit card. Each rule keeps a
// rolling window of future occurrences generated as real transactions.

type RecurrenceRow = Awaited<ReturnType<typeof listRecurrences>>[number];

const typeSchema = z.enum(["expense", "income"]);

function splitsFromRow(row: RecurrenceRow) {
  return row.splits.length > 1
    ? row.splits.map((split) => ({
        personId: split.personId,
        amount: Math.abs(split.amount).toString(),
      }))
    : [];
}

async function selfPersonId() {
  return (await getTransactionFormOptions()).defaultPersonId ?? "";
}

export function registerRecurrenceTools(server: McpServer) {
  server.registerTool(
    "list_recurrences",
    {
      title: "Recurrences",
      description:
        "Repeating incomes and expenses. Defaults to active ones. `needsExtension` means few future occurrences are left (see extend_recurrence); `canAdvance` means there's a pending occurrence that can be paid early.",
      inputSchema: {
        status: z.enum(["active", "finished", "all"]).optional(),
        accountId: z.string().optional(),
        accountGroup: z.enum(["cards", "nonCards"]).optional(),
        categoryId: z.string().optional(),
        personId: z.string().optional(),
        search: z.string().optional(),
        type: z.enum(["all", "income", "expenses"]).optional(),
      },
      annotations: { readOnlyHint: true },
    },
    async ({ accountGroup, ...filters }) =>
      json(
        await listRecurrences({
          ...filters,
          accountId:
            filters.accountId ??
            (accountGroup === "cards"
              ? ALL_CARDS_ACCOUNT_FILTER
              : accountGroup === "nonCards"
                ? ALL_NON_CARD_ACCOUNTS_FILTER
                : undefined),
        }),
      ),
  );

  server.registerTool(
    "create_recurrence",
    {
      title: "Create a recurrence",
      description:
        "Creates a repeating income/expense and generates its upcoming occurrences. Send cardId for a credit-card recurrence (subscription on the card); otherwise it's on a bank/cash account and paymentMethod is required. Confirm with the user before calling.",
      inputSchema: {
        accountId: z.string(),
        cardId: z.string().optional().describe("Physical card id, for credit-card recurrences only."),
        categoryId: z.string(),
        description: z.string().min(1),
        type: typeSchema,
        amount: amountSchema,
        frequency: z.enum(["DAILY", "WEEKLY", "MONTHLY"]),
        startDate: dateSchema.optional().describe("First occurrence. Defaults to today."),
        endDate: dateSchema.optional().describe("Last possible occurrence. Omit for no end."),
        paymentMethod: paymentMethodSchema.optional(),
        personId: z.string().optional().describe("Who it belongs to. Defaults to the user."),
        splits: splitsSchema.optional(),
      },
    },
    async (input) => {
      const common = {
        type: input.type,
        amount: input.amount,
        description: input.description,
        accountId: input.accountId,
        categoryId: input.categoryId,
        personId: input.personId ?? input.splits?.[0]?.personId ?? (await selfPersonId()),
        splits: input.splits ?? [],
        startDate: input.startDate ?? todayCalendarDate(),
        endDate: input.endDate ?? "",
        frequency: input.frequency,
      };
      return actionResult(
        input.cardId
          ? await createCreditRecurrence({ ...common, cardId: input.cardId })
          : await createDebitRecurrence({ ...common, paymentMethod: input.paymentMethod ?? "" }),
      );
    },
  );

  server.registerTool(
    "update_recurrence",
    {
      title: "Edit a recurrence",
      description:
        "Changes only the fields sent; frequency and start date can't change. Applies to the rule and its future pending occurrences (past or completed ones stay as they were). Confirm with the user before calling.",
      inputSchema: {
        id: z.string(),
        accountId: z.string().optional(),
        cardId: z.string().optional(),
        categoryId: z.string().optional(),
        description: z.string().min(1).optional(),
        type: typeSchema.optional(),
        amount: amountSchema.optional(),
        endDate: z
          .string()
          .optional()
          .describe("YYYY-MM-DD, or empty string to remove the end date."),
        paymentMethod: paymentMethodSchema.optional(),
        personId: z.string().optional(),
        splits: splitsSchema.optional(),
      },
    },
    async ({ id, ...patch }) => {
      const row = (await listRecurrences({ status: "all" })).find((item) => item.id === id);
      if (!row) return toolError("Not found");

      const content = {
        type: patch.type ?? (row.amount < 0 ? "expense" : "income"),
        amount: patch.amount ?? Math.abs(row.amount).toString(),
        description: patch.description ?? row.description,
        accountId: patch.accountId ?? row.accountId,
        categoryId: patch.categoryId ?? row.categoryId ?? "",
        personId: patch.personId ?? patch.splits?.[0]?.personId ?? row.splits[0]?.personId ?? "",
        splits: patch.splits ?? (patch.personId ? [] : splitsFromRow(row)),
        endDate: patch.endDate ?? (row.endDate ? dateOnlyKey(row.endDate) : ""),
        startDate: dateOnlyKey(row.startDate),
      } as const;

      return actionResult(
        row.cardId
          ? await updateCreditRecurrence(id, { ...content, cardId: patch.cardId ?? row.cardId })
          : await updateDebitRecurrence(id, {
              ...content,
              paymentMethod: patch.paymentMethod ?? row.paymentMethod ?? "",
            }),
      );
    },
  );

  server.registerTool(
    "delete_recurrence",
    {
      title: "Delete a recurrence",
      description:
        "Deletes the rule and its future pending occurrences; past/completed ones are kept as normal transactions. Always confirm with the user before calling.",
      inputSchema: { id: z.string() },
      annotations: { destructiveHint: true },
    },
    async ({ id }) => actionResult(await deleteRecurrence(id)),
  );

  server.registerTool(
    "extend_recurrence",
    {
      title: "Generate more occurrences",
      description: "Generates the next window of occurrences for a recurrence running low (needsExtension).",
      inputSchema: { id: z.string() },
    },
    async ({ id }) => actionResult(await extendRecurrenceGeneration(id)),
  );

  server.registerTool(
    "advance_recurrence",
    {
      title: "Pay the next occurrence early",
      description:
        "Settles the recurrence's soonest pending occurrence today (moves its date to today and marks it completed). Confirm with the user before calling.",
      inputSchema: { id: z.string() },
    },
    async ({ id }) => actionResult(await advanceRecurrenceOccurrence(id)),
  );
}
