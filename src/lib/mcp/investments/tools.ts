import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import { todayCalendarDate } from "@/lib/date";
import {
  createInvestmentAccount,
  createInvestmentMovement,
  deleteInvestmentAccount,
  getInvestmentAccountDetail,
  listInvestmentAccounts,
  listMovementPeople,
  listTransferAccounts,
  toggleInvestmentAccountStatus,
  updateInvestmentAccount,
} from "@/app/[locale]/(app)/investments/actions";
import { actionResult, amountSchema, dateSchema, json, readResult, toolError } from "../shared";

// The investments screen: investment and "caixinha" (pocket) accounts,
// and their movements — contributions and withdrawals (a transfer to/from
// a bank account) and yields (growth on its own).

const investmentTypeSchema = z.enum(["INVESTMENT", "POCKET"]);

export function registerInvestmentTools(server: McpServer) {
  server.registerTool(
    "list_investment_accounts",
    {
      title: "Investments and pockets",
      description: "Every investment and pocket ('caixinha') account with its current balance.",
      annotations: { readOnlyHint: true },
    },
    async () => json(await listInvestmentAccounts()),
  );

  server.registerTool(
    "get_investment_account",
    {
      title: "Investment detail",
      description: "One investment/pocket account: balance, total contributed, yields and its movements.",
      inputSchema: { id: z.string() },
      annotations: { readOnlyHint: true },
    },
    async ({ id }) => readResult(await getInvestmentAccountDetail(id)),
  );

  server.registerTool(
    "get_investment_movement_options",
    {
      title: "Investments: accounts and people for a movement",
      description:
        "Bank accounts money can come from / go to in a contribution or withdrawal, and the people it can be attributed to.",
      annotations: { readOnlyHint: true },
    },
    async () => {
      const [accounts, people] = await Promise.all([listTransferAccounts(), listMovementPeople()]);
      return json({ accounts, people });
    },
  );

  server.registerTool(
    "create_investment_account",
    {
      title: "Create an investment or pocket",
      description: "Creates an investment or pocket ('caixinha') account. Confirm with the user before calling.",
      inputSchema: { name: z.string().min(1), type: investmentTypeSchema },
    },
    async ({ name, type }) => actionResult(await createInvestmentAccount({ name, type })),
  );

  server.registerTool(
    "update_investment_account",
    {
      title: "Edit an investment or pocket",
      description: "Changes only the fields sent. Confirm with the user before calling.",
      inputSchema: {
        id: z.string(),
        name: z.string().min(1).optional(),
        type: investmentTypeSchema.optional(),
      },
    },
    async ({ id, name, type }) => {
      const row = (await listInvestmentAccounts()).find((account) => account.id === id);
      if (!row) return toolError("Not found");
      return actionResult(
        await updateInvestmentAccount(id, {
          name: name ?? row.name,
          type: type ?? (row.type as "INVESTMENT" | "POCKET"),
        }),
      );
    },
  );

  server.registerTool(
    "delete_investment_account",
    {
      title: "Delete an investment or pocket",
      description:
        "Deletes an investment/pocket account. The app explains when it can't. Always confirm with the user before calling.",
      inputSchema: { id: z.string() },
      annotations: { destructiveHint: true },
    },
    async ({ id }) => actionResult(await deleteInvestmentAccount(id)),
  );

  server.registerTool(
    "toggle_investment_account_status",
    {
      title: "Archive / reactivate an investment or pocket",
      description: "Switches an investment/pocket account between active and archived.",
      inputSchema: { id: z.string() },
    },
    async ({ id }) => actionResult(await toggleInvestmentAccountStatus(id)),
  );

  server.registerTool(
    "create_investment_movement",
    {
      title: "Contribute, withdraw or record a yield",
      description:
        "CONTRIBUTION moves money from a bank account into the investment; WITHDRAWAL moves it back to a bank account (both need transferAccountId); YIELD records growth with no other account. Confirm with the user before calling.",
      inputSchema: {
        accountId: z.string().describe("Investment/pocket account id."),
        kind: z.enum(["CONTRIBUTION", "YIELD", "WITHDRAWAL"]),
        amount: amountSchema,
        date: dateSchema.optional().describe("Defaults to today."),
        description: z.string().optional(),
        transferAccountId: z.string().optional().describe("Bank account; required unless kind=YIELD."),
        personId: z.string().optional().describe("Whose money it is. Defaults to the user."),
      },
    },
    async ({ accountId, ...input }) =>
      actionResult(
        await createInvestmentMovement(accountId, {
          kind: input.kind,
          amount: input.amount,
          date: input.date ?? todayCalendarDate(),
          description: input.description ?? "",
          transferAccountId: input.transferAccountId ?? "",
          personId: input.personId ?? "",
        }),
      ),
  );
}
