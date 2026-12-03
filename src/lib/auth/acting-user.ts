import { AsyncLocalStorage } from "node:async_hooks";

// Lets a caller that authenticated the user some other way than the
// browser's Neon Auth session cookie — today only the MCP endpoint
// (src/app/api/mcp/route.ts), after verifying the OAuth access token Neon
// Auth issued for it — run the screens' own Server Actions on that user's
// behalf. Those actions resolve the user through their own
// `requireUserId()`, which checks this first and falls back to the
// session cookie, so the MCP tools reuse exactly the same validation,
// invoice/installment/split rules and per-user `where: { userId }`
// scoping as the screens instead of a second copy of that logic.
//
// Scoped per async call chain (AsyncLocalStorage), never a module-level
// variable: a Server Action invoked by a browser runs in its own request
// and never sees another request's acting user. Only ever set from a
// verified token's `sub` — never from client-supplied input.
const actingUserStorage = new AsyncLocalStorage<string>();

export function runAsUser<T>(userId: string, fn: () => Promise<T>): Promise<T> {
  return actingUserStorage.run(userId, fn);
}

export function getActingUserId(): string | undefined {
  return actingUserStorage.getStore();
}
