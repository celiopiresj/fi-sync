import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import {
  createAccount,
  deleteAccount,
  getAccountDetail,
  listAccounts,
  toggleAccountStatus,
  toggleDefaultAccount,
  updateAccount,
} from "@/app/[locale]/(app)/accounts/actions";
import { accountToFormValues } from "@/app/[locale]/(app)/accounts/_schema/schema";
import { actionResult, json, readResult, toolError } from "../shared";

// The accounts screen (checking, savings, cash). Credit cards live in the
// cards tools; investment/pocket accounts in the investments tools.

const accountTypeSchema = z.enum(["CHECKING", "SAVINGS", "CASH"]);
const initialBalanceSchema = z
  .string()
  .describe("Opening balance (positive, '.' or ','). Empty string removes it.");

export function registerAccountTools(server: McpServer) {
  server.registerTool(
    "list_accounts",
    {
      title: "Bank and cash accounts",
      description: "Every checking, savings and cash account with its current balance.",
      annotations: { readOnlyHint: true },
    },
    async () => json(await listAccounts()),
  );

  server.registerTool(
    "get_account",
    {
      title: "Account detail",
      description: "One checking/savings/cash account: balance and how much belongs to each person.",
      inputSchema: { id: z.string() },
      annotations: { readOnlyHint: true },
    },
    async ({ id }) => readResult(await getAccountDetail(id)),
  );

  server.registerTool(
    "create_account",
    {
      title: "Create an account",
      description: "Creates a checking, savings or cash account. Confirm with the user before calling.",
      inputSchema: {
        name: z.string().min(1),
        type: accountTypeSchema,
        initialBalance: initialBalanceSchema.optional(),
      },
    },
    async ({ name, type, initialBalance }) =>
      actionResult(await createAccount({ name, type, initialBalance: initialBalance ?? "" })),
  );

  server.registerTool(
    "update_account",
    {
      title: "Edit an account",
      description: "Changes only the fields sent. Confirm with the user before calling.",
      inputSchema: {
        id: z.string(),
        name: z.string().min(1).optional(),
        type: accountTypeSchema.optional(),
        initialBalance: initialBalanceSchema.optional(),
      },
    },
    async ({ id, ...patch }) => {
      const row = (await listAccounts()).find((account) => account.id === id);
      if (!row) return toolError("Not found");
      const current = accountToFormValues(row, undefined);
      return actionResult(
        await updateAccount(id, {
          name: patch.name ?? current.name,
          type: patch.type ?? current.type,
          initialBalance: patch.initialBalance ?? current.initialBalance,
        }),
      );
    },
  );

  server.registerTool(
    "delete_account",
    {
      title: "Delete an account",
      description:
        "Deletes an account TOGETHER WITH ALL OF ITS TRANSACTIONS — irreversible. Suggest archiving (toggle_account_status) instead, and only call after the user explicitly confirms losing those transactions.",
      inputSchema: { id: z.string() },
      annotations: { destructiveHint: true },
    },
    async ({ id }) => actionResult(await deleteAccount(id)),
  );

  server.registerTool(
    "toggle_account_status",
    {
      title: "Archive / reactivate an account",
      description: "Switches an account between active and archived.",
      inputSchema: { id: z.string() },
    },
    async ({ id }) => actionResult(await toggleAccountStatus(id)),
  );

  server.registerTool(
    "toggle_default_account",
    {
      title: "Set / unset the default account",
      description: "Marks the account as the default one for new transactions, or removes that mark.",
      inputSchema: { id: z.string() },
    },
    async ({ id }) => actionResult(await toggleDefaultAccount(id)),
  );
}
