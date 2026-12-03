import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import { getHomeOverview } from "@/app/[locale]/(app)/(home)/actions";
import { getMoreOverview } from "@/app/[locale]/(app)/more/actions";
import { getWalletOverview } from "@/app/[locale]/(app)/wallet/actions";
import {
  getProjectionDetail,
  getProjections,
} from "@/app/[locale]/(app)/projections/actions";
import { json, monthSchema, readResult } from "../shared";

// Read-only summary screens: home, wallet ("Carteira"), "Mais" and
// projections. Each tool returns what that screen's own action returns.
export function registerOverviewTools(server: McpServer) {
  server.registerTool(
    "get_home_overview",
    {
      title: "Home dashboard",
      description:
        "The home screen: this month's income, expenses and balance, upcoming bills, card invoices, budget status and spending by category.",
      annotations: { readOnlyHint: true },
    },
    async () => json(await getHomeOverview()),
  );

  server.registerTool(
    "get_wallet_overview",
    {
      title: "Wallet: balances of every account",
      description:
        "The wallet screen: balance of every bank, cash, investment and pocket account, plus credit-card usage, and the total net worth.",
      annotations: { readOnlyHint: true },
    },
    async () => json(await getWalletOverview()),
  );

  server.registerTool(
    "get_more_overview",
    {
      title: "'More' screen summary",
      description: "The 'More' screen summary: budget and recurrences highlights for this month.",
      annotations: { readOnlyHint: true },
    },
    async () => json(await getMoreOverview()),
  );

  server.registerTool(
    "get_projections",
    {
      title: "Cash-flow projection",
      description:
        "Projected balance for the next months, from recurrences, installments, invoices and loans already recorded.",
      inputSchema: {
        monthsAhead: z.number().int().min(1).max(12).optional().describe("Defaults to 6."),
      },
      annotations: { readOnlyHint: true },
    },
    async ({ monthsAhead }) => json(await getProjections(monthsAhead ?? 6)),
  );

  server.registerTool(
    "get_projection_month",
    {
      title: "Projection detail for one month",
      description: "Itemized projection (each expected income and expense) for one future month.",
      inputSchema: { month: monthSchema },
      annotations: { readOnlyHint: true },
    },
    async ({ month }) => readResult(await getProjectionDetail(month)),
  );
}
