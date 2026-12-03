import { ConsentView } from "./_components/consent-view";

// Consent page for Neon Auth's OAuth provider (MCP clients such as
// Gemini — see docs/mcp.md). Not public: proxy.ts sends anyone without a
// session to sign-in, and the provider only redirects here after sign-in.
export default function OAuthConsentPage() {
  return <ConsentView />;
}
