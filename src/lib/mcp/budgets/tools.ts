import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import {
  copyBudgetFromPreviousMonth,
  createBudget,
  createBudgetGroup,
  deleteBudgetGroup,
  getBudgetFormOptions,
  getBudgetWithSpending,
  listBudgetGroups,
  suggestBudgetLimits,
  updateBudget,
  updateBudgetGroup,
} from "@/app/[locale]/(app)/budgets/actions";
import { actionResult, amountSchema, currentMonth, json, monthSchema } from "../shared";

// The budgets screen: a monthly plan (expected income + a limit per
// category, optionally grouped) compared against what was actually spent.

const budgetValuesShape = {
  expectedIncome: amountSchema.describe("Expected income for the month."),
  items: z
    .array(
      z.object({
        categoryId: z.string(),
        limit: amountSchema.describe("Spending limit for this category (0 allowed)."),
        groupId: z.string().optional().describe("Budget group id (list_budget_groups)."),
      }),
    )
    .min(1)
    .describe("The FULL list of category limits — categories left out are removed from the budget."),
};

export function registerBudgetTools(server: McpServer) {
  server.registerTool(
    "get_budget",
    {
      title: "Budget for a month",
      description:
        "The month's budget with each category's limit, how much was spent and how much is left. Returns no budget when the month has none yet.",
      inputSchema: { month: monthSchema.optional().describe("Defaults to the current month.") },
      annotations: { readOnlyHint: true },
    },
    async ({ month }) => json(await getBudgetWithSpending(month ?? currentMonth())),
  );

  server.registerTool(
    "get_budget_options",
    {
      title: "Budget: categories and groups",
      description: "Categories and budget groups available when building a budget.",
      annotations: { readOnlyHint: true },
    },
    async () => json(await getBudgetFormOptions()),
  );

  server.registerTool(
    "suggest_budget_limits",
    {
      title: "Suggest budget limits",
      description: "Suggested limit per category from the average spending of the last months.",
      annotations: { readOnlyHint: true },
    },
    async () => actionResult(await suggestBudgetLimits()),
  );

  server.registerTool(
    "create_budget",
    {
      title: "Create a month's budget",
      description: "Creates the budget for a month that has none. Confirm with the user before calling.",
      inputSchema: { month: monthSchema, ...budgetValuesShape },
    },
    async ({ month, expectedIncome, items }) =>
      actionResult(await createBudget(month, { expectedIncome, items })),
  );

  server.registerTool(
    "update_budget",
    {
      title: "Edit a budget",
      description:
        "Replaces a budget's expected income and category limits (budget id from get_budget). Send every item that should remain. Confirm with the user before calling.",
      inputSchema: { budgetId: z.string(), ...budgetValuesShape },
    },
    async ({ budgetId, expectedIncome, items }) =>
      actionResult(await updateBudget(budgetId, { expectedIncome, items })),
  );

  server.registerTool(
    "copy_budget_from_previous_month",
    {
      title: "Copy last month's budget",
      description: "Creates this month's budget as a copy of the previous month's.",
      inputSchema: { month: monthSchema.describe("The month to create.") },
    },
    async ({ month }) => actionResult(await copyBudgetFromPreviousMonth(month)),
  );

  server.registerTool(
    "list_budget_groups",
    {
      title: "Budget groups",
      description: "Groups used to organize budget categories (e.g. Essentials, Leisure).",
      annotations: { readOnlyHint: true },
    },
    async () => json(await listBudgetGroups()),
  );

  server.registerTool(
    "create_budget_group",
    {
      title: "Create a budget group",
      description: "Creates a group to organize budget categories.",
      inputSchema: { name: z.string().min(1) },
    },
    async ({ name }) => actionResult(await createBudgetGroup({ name })),
  );

  server.registerTool(
    "rename_budget_group",
    {
      title: "Rename a budget group",
      description: "Renames a budget group.",
      inputSchema: { id: z.string(), name: z.string().min(1) },
    },
    async ({ id, name }) => actionResult(await updateBudgetGroup(id, { name })),
  );

  server.registerTool(
    "delete_budget_group",
    {
      title: "Delete a budget group",
      description:
        "Deletes a budget group; its categories stay in the budget, ungrouped. Confirm with the user before calling.",
      inputSchema: { id: z.string() },
      annotations: { destructiveHint: true },
    },
    async ({ id }) => actionResult(await deleteBudgetGroup(id)),
  );
}
