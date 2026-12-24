import { safeOAuthReturnPath } from "@/lib/auth/oauth-visit";

export type AuthProviderErrorKey =
  | "accountNotLinked"
  | "accessDenied"
  | "emailNotVerified"
  | "signupDisabled"
  | "sessionExpired"
  | "generic";

const ERROR_CODE_MAP: Record<string, AuthProviderErrorKey> = {
  account_not_linked: "accountNotLinked",
  access_denied: "accessDenied",
  oauth_cancelled: "accessDenied",
  email_not_verified: "emailNotVerified",
  unable_to_create_user: "signupDisabled",
  signup_disabled: "signupDisabled",
  state_mismatch: "sessionExpired",
  invalid_code: "sessionExpired",
  unable_to_get_user_info: "sessionExpired",
  please_restart_the_process: "sessionExpired",
};

export function resolveAuthErrorKey(code: string | null | undefined): AuthProviderErrorKey | null {
  if (!code) return null;
  const normalized = code.trim().toLowerCase();
  if (!normalized) return null;
  return ERROR_CODE_MAP[normalized] ?? "generic";
}

// Extracts an `?error=` code placed in the URL by Neon Auth / Better Auth
// (e.g. `error=account_not_linked` after a Google OAuth bounce) and any
// nested safe `/auth/sign-in?...` OAuth return path carried inside `next=`.
export function parseAuthReturnParams(search: string): {
  errorCode: string | null;
  nestedOAuthPath: string | null;
} {
  const params = new URLSearchParams(search);
  const errorCode = params.get("error");
  const nestedOAuthPath = safeOAuthReturnPath(params.get("next") ?? undefined);
  return { errorCode, nestedOAuthPath };
}
