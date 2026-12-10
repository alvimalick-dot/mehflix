import type { NextConfig } from "next";
import { staticSecurityHeaders } from "./src/lib/security-headers";

/** Vendor photos are served from Supabase Storage (local stack or a hosted project). */
const mediaHosts: NonNullable<NextConfig["images"]>["remotePatterns"] = [
  { protocol: "http", hostname: "127.0.0.1", port: "54321", pathname: "/storage/v1/object/public/**" },
  { protocol: "http", hostname: "localhost", port: "54321", pathname: "/storage/v1/object/public/**" },
  { protocol: "https", hostname: "*.supabase.co", pathname: "/storage/v1/object/public/**" },
];

const custom = process.env.MEHFLIX_MEDIA_BASE_URL;
if (custom) {
  const u = new URL(custom);
  mediaHosts.push({
    protocol: u.protocol.replace(":", "") as "http" | "https",
    hostname: u.hostname,
    port: u.port,
    pathname: `${u.pathname.replace(/\/$/, "")}/**`,
  });
}

const nextConfig: NextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  images: { remotePatterns: mediaHosts },
  // The Content-Security-Policy is per request (nonce), so it is set in src/proxy.ts.
  async headers() {
    return [{ source: "/:path*", headers: staticSecurityHeaders(process.env.NODE_ENV === "production") }];
  },
};

export default nextConfig;
