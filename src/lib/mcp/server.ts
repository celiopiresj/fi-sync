import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { registerTransactionTools } from "./transactions/tools";

// One fresh server per request (the endpoint is stateless — see
// src/app/api/mcp/route.ts). Each screen exposed over MCP registers its
// own tools from its own module, the way transactions does here.
export function createFiSyncMcpServer() {
  const server = new McpServer(
    { name: "fi-sync", version: "1.0.0" },
    {
      instructions:
        "fi-sync is the user's personal finance app (amounts in BRL). Start with get_transaction_options to learn the ids of accounts, cards, categories and people. Amounts are signed: positive is income, negative is expense. Always confirm with the user before creating, editing or deleting anything.",
    },
  );
  registerTransactionTools(server);
  return server;
}
