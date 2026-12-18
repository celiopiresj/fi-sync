import { z } from "zod";
import { isPluggyConfigured } from "@/lib/open-finance/access";
import { checkedCursor } from "@/lib/open-finance/normalize";
import { OpenFinanceError, pluggyAccountSchema, pluggyItemSchema, pluggyTransactionSchema } from "@/lib/open-finance/schema";

const API = "https://api.pluggy.ai";

// The fixed API step a path belongs to ("auth", "webhooks",
// "connect_token", "items", "accounts", "transactions") — never the ids or
// query string, so it is safe to show and log.
function pluggyStep(path: string): string {
  const segments = path.split("?")[0].split("/").filter(Boolean);
  return (segments[0] === "v2" ? segments[1] : segments[0]) ?? "unknown";
}

// Pluggy's own error label (e.g. INVALID_PARAMETERS), kept only when it
// is a plain constant; the message text is never echoed.
async function pluggyErrorCode(response: Response): Promise<string | null> {
  try {
    const body: unknown = await response.json();
    const code = body && typeof body === "object" && "codeDescription" in body ? body.codeDescription : null;
    return typeof code === "string" && /^[A-Z0-9_]{1,64}$/.test(code) ? code : null;
  } catch { return null; }
}

function providerError(path: string, reason: string): OpenFinanceError {
  const detail = `${pluggyStep(path)} · ${reason}`;
  console.error(`[open-finance] Pluggy request failed: ${detail}`);
  return new OpenFinanceError("provider", detail);
}

// Credentials and API keys stay in this server-side client. Fixed paths,
// no redirects and no-store prevent an upstream URL or cached response
// from leaking financial data or the key.
async function readJson(path: string, init: RequestInit) {
  let response: Response;
  try {
    response = await fetch(`${API}${path}`, {
      ...init, cache: "no-store", redirect: "error", signal: AbortSignal.timeout(20000),
    });
  } catch (error) {
    throw providerError(path, error instanceof Error && error.name === "TimeoutError" ? "timeout" : "network");
  }
  if (!response.ok) {
    const code = await pluggyErrorCode(response);
    throw providerError(path, code ? `${response.status} ${code}` : String(response.status));
  }
  if (response.status === 204) return null;
  try {
    return await response.json();
  } catch {
    throw providerError(path, "invalid-json");
  }
}

export async function createPluggyClient() {
  if (!isPluggyConfigured()) throw new OpenFinanceError("configuration");
  const auth = z.object({ apiKey: z.string().min(1) }).safeParse(await readJson("/auth", {
    method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ clientId: process.env.PLUGGY_CLIENT_ID, clientSecret: process.env.PLUGGY_CLIENT_SECRET }),
  }));
  if (!auth.success) throw providerError("/auth", "unexpected-response");
  const headers = { "X-API-KEY": auth.data.apiKey };
  async function get<T>(path: string, schema: z.ZodType<T>): Promise<T> {
    const result = schema.safeParse(await readJson(path, { headers }));
    if (!result.success) throw providerError(path, "unexpected-response");
    return result.data;
  }
  async function post<T>(path: string, body: unknown, schema: z.ZodType<T>, method: "POST" | "PATCH" = "POST"): Promise<T> {
    const result = schema.safeParse(await readJson(path, {
      method, headers: { ...headers, "Content-Type": "application/json" }, body: JSON.stringify(body),
    }));
    if (!result.success) throw providerError(path, "unexpected-response");
    return result.data;
  }
  return {
    meuPluggyConnectToken: (options: { clientUserId: string; oauthRedirectUri?: string }) =>
      // MeuPluggy authorizes a separate proxy item for the app. A proxy made
      // in the Dashboard can otherwise block the widget before authorization
      // with ITEM_USER_ALREADY_EXISTS. This flag does not reuse that item:
      // a new consent must still pass our provider-side owner/connector check.
      post("/connect_token", { options: { ...options, avoidDuplicates: false } }, z.object({ accessToken: z.string().min(1).max(16000) })),
    ensureWebhooks: async (url: string, signature: string) => {
      const hookSchema = z.object({ id: z.uuid(), event: z.string(), url: z.string(), disabledAt: z.string().nullish(), headers: z.record(z.string(), z.string()).nullish() });
      const hooks = await get("/webhooks", z.object({ results: z.array(hookSchema) }).nullable().transform((value) => value ?? { results: [] }));
      for (const event of ["item/created", "item/updated"]) {
        const existing = hooks.results.find((hook) => hook.event === event && hook.url === url);
        if (existing && !existing.disabledAt && existing.headers?.["x-fi-sync-pluggy-signature"] === signature) continue;
        await post(existing ? `/webhooks/${existing.id}` : "/webhooks", { event, url, headers: { "x-fi-sync-pluggy-signature": signature }, ...(existing ? { enabled: true } : {}) }, z.object({ id: z.uuid() }), existing ? "PATCH" : "POST");
      }
    },
    item: (id: string) => get(`/items/${encodeURIComponent(id)}`, pluggyItemSchema),
    accounts: async (itemId: string) => {
      const data = await get(`/accounts?${new URLSearchParams({ itemId })}`, z.object({ results: z.array(pluggyAccountSchema) }));
      if (data.results.some((account) => account.itemId !== itemId)) throw new OpenFinanceError("provider", "accounts · mismatch");
      return data.results;
    },
    page: async (accountId: string, fromDate: string, toDate: string, cursor: string | null) => {
      const query = cursor ? checkedCursor(cursor, accountId, fromDate, toDate) : `?${new URLSearchParams({ accountId, dateFrom: fromDate, dateTo: toDate })}`;
      const page = await get(`/v2/transactions${query}`, z.object({ results: z.array(pluggyTransactionSchema), next: z.string().nullable() }));
      if (page.results.some((row) => row.accountId !== accountId)) throw new OpenFinanceError("provider", "transactions · mismatch");
      if (page.next) checkedCursor(page.next, accountId, fromDate, toDate);
      return page;
    },
    transaction: async (accountId: string, id: string) => {
      const page = await get(`/v2/transactions?${new URLSearchParams({ accountId, ids: id })}`, z.object({ results: z.array(pluggyTransactionSchema) }));
      const row = page.results.find((entry) => entry.id === id && entry.accountId === accountId);
      if (!row) throw new OpenFinanceError("provider", "transactions · not-found");
      return row;
    },
  };
}
