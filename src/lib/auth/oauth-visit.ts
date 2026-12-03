// Neon Auth's OAuth provider (used by MCP clients such as Gemini — see
// docs/mcp.md) sends the user to our sign-in page with its own signed
// authorization request in the query string (client_id, scope, sig, ...).
// These helpers recognize that visit and carry the query through a
// Google round trip, so signing in on the page can resume the
// authorization instead of landing on the app's home screen.

const SIGN_IN_PATH = "/auth/sign-in";

export function isOAuthVisit(search: string): boolean {
  return new URLSearchParams(search).has("client_id");
}

// `prompt=login`/`prompt=create` ask the user to sign in again even with a
// session, so continuing straight away would just loop back here.
export function mustSignInAgain(search: string): boolean {
  const prompt = new URLSearchParams(search).get("prompt") ?? "";
  return /\b(login|create)\b/.test(prompt);
}

// Where Google should send the user back to: our own /auth/callback (which
// exchanges the session verifier and syncs the user row) with the sign-in
// page — query included — as the next stop.
export function oauthCallbackUrl(search: string): string {
  const next = `${SIGN_IN_PATH}${search}`;
  return `/auth/callback?next=${encodeURIComponent(next)}`;
}

// Only ever follows a `next` that points back at the sign-in page itself,
// never an arbitrary path or another origin (open-redirect guard).
export function safeOAuthReturnPath(next: string | undefined): string | null {
  if (!next) return null;
  if (!next.startsWith(`${SIGN_IN_PATH}?`)) return null;
  if (next.includes("//") || next.includes("\\")) return null;
  return isOAuthVisit(next.slice(SIGN_IN_PATH.length)) ? next : null;
}
