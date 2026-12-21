import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { registerAccountTools } from "./accounts/tools";
import { registerBudgetTools } from "./budgets/tools";
import { registerCardTools } from "./cards/tools";
import { registerCategoryTools } from "./categories/tools";
import { registerInvestmentTools } from "./investments/tools";
import { registerInvoiceTools } from "./invoices/tools";
import { registerLoanTools } from "./loans/tools";
import { registerOpenFinanceTools } from "./open-finance/tools";
import { registerOverviewTools } from "./overview/tools";
import { registerPeopleTools } from "./people/tools";
import { registerRecurrenceTools } from "./recurrences/tools";
import { registerTransactionTools } from "./transactions/tools";

// One fresh server per request (the endpoint is stateless — see
// src/app/api/mcp/route.ts). Each screen exposed over MCP registers its
// own tools from its own module, each calling that screen's Server
// Actions. Open Finance is registered only for its owner
// (`openFinance`, see isOpenFinanceOwner): other users never see those
// tools. Deliberately left out: Telegram linking, statement file import
// and sign-in/account security.
// `origin` is the app's public origin (see mcpPublicOrigin in the route):
// the icon URLs must be absolute URLs a client can fetch without signing
// in (the proxy leaves paths with a file extension public).
// `iconDataUri` is the 48×48 icon inline (src/lib/mcp/icon.ts), for
// clients that don't fetch icon URLs.
export function createFiSyncMcpServer(
  origin: string,
  iconDataUri: string,
  options: { openFinance: boolean },
) {
  const server = new McpServer(
    {
      name: "fi-sync",
      title: "Fi-sync",
      version: "1.1.0",
      websiteUrl: origin,
      icons: [
        { src: iconDataUri, mimeType: "image/png", sizes: ["48x48"] },
        { src: `${origin}/icons/icon-96.png`, mimeType: "image/png", sizes: ["96x96"] },
        { src: `${origin}/icons/icon-192.png`, mimeType: "image/png", sizes: ["192x192"] },
        { src: `${origin}/icons/icon-512.png`, mimeType: "image/png", sizes: ["512x512"] },
      ],
    },
    {
      instructions:
        "fi-sync is the user's personal finance app (amounts in BRL, dates YYYY-MM-DD). Start with get_transaction_options to learn the ids of accounts, cards, categories and people; get_home_overview and get_wallet_overview give the big picture. Amounts in results are signed: positive is income, negative is expense. Always confirm with the user before creating, editing, paying or deleting anything.",
    },
  );
  registerOverviewTools(server);
  registerTransactionTools(server);
  registerAccountTools(server);
  registerCardTools(server);
  registerInvoiceTools(server);
  registerCategoryTools(server);
  registerPeopleTools(server);
  registerRecurrenceTools(server);
  registerBudgetTools(server);
  registerLoanTools(server);
  registerInvestmentTools(server);
  if (options.openFinance) registerOpenFinanceTools(server);
  return server;
}
