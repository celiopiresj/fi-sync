import { ImageResponse } from "next/og";
import { getLogoIconDataUri } from "@/lib/pwa-icon";

// The app logo centered on white at `size`×`size` px, as a PNG response —
// for icon routes that aren't in the PWA manifest (e.g. /favicon.ico,
// which MCP clients and favicon crawlers request on the app's domain).
export function appIconResponse(size: number) {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          background: "#ffffff",
        }}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={getLogoIconDataUri()} width={size * 0.8} height={size * 0.8} alt="" />
      </div>
    ),
    { width: size, height: size },
  );
}
