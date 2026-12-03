import type { NextConfig } from "next";
import createNextIntlPlugin from "next-intl/plugin";
import { withSerwist } from "@serwist/turbopack";

const nextConfig: NextConfig = {
  /* config options here */
  allowedDevOrigins: ["192.168.3.9"],
  // MCP clients look for the OAuth protected-resource metadata of
  // /api/mcp under /.well-known/ (RFC 9728), which the App Router can't
  // host as a folder — see src/app/api/oauth-protected-resource/route.ts.
  // Neon Auth's OAuth provider requires its login and consent pages to
  // refuse being framed (clickjacking on an "Allow" button). Must be a
  // response header: a <meta> CSP ignores frame-ancestors.
  async headers() {
    const noFraming = [
      { key: "Content-Security-Policy", value: "frame-ancestors 'none'" },
      { key: "X-Frame-Options", value: "DENY" },
    ];
    return [
      { source: "/:locale/auth/sign-in", headers: noFraming },
      { source: "/:locale/oauth/consent", headers: noFraming },
    ];
  },
  async rewrites() {
    return [
      {
        source: "/.well-known/oauth-protected-resource",
        destination: "/api/oauth-protected-resource",
      },
      {
        source: "/.well-known/oauth-protected-resource/:path*",
        destination: "/api/oauth-protected-resource",
      },
    ];
  },
  experimental: {
    serverActions: {
      // The fatura/extrato import uploads the file through a Server
      // Action, and Next.js caps an action body at 1 MB by default — a
      // phone photo of a statement is routinely several times that.
      // Kept in step with MAX_IMPORT_FILE_BYTES (src/lib/statement-import/
      // schema.ts), which is what actually rejects an oversized file,
      // with a little headroom for the multipart envelope.
      bodySizeLimit: "10mb",
    },
  },
};

const withNextIntl = createNextIntlPlugin();

export default withSerwist(withNextIntl(nextConfig));
