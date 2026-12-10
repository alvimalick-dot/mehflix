/**
 * Security headers for the website. The Content-Security-Policy needs a fresh nonce per
 * request, so proxy.ts sets it; the static headers are set in next.config.ts.
 */

/** Where the browser may load images from and upload files to (Supabase Storage). */
function storageOrigins(dev: boolean): string[] {
  const origins = ["https://*.supabase.co"];
  const custom = process.env.MEHFLIX_MEDIA_BASE_URL;
  if (custom) {
    try {
      origins.push(new URL(custom).origin);
    } catch {
      // Ignore a malformed value rather than weaken the policy.
    }
  }
  if (dev) origins.push("http://127.0.0.1:54321", "http://localhost:54321");
  return origins;
}

export function buildCsp(nonce: string, dev: boolean): string {
  const storage = storageOrigins(dev).join(" ");
  return [
    "default-src 'self'",
    // Next.js puts the nonce on its own scripts; 'strict-dynamic' lets those load their chunks.
    // React needs eval only in development for its debugging tools.
    `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'${dev ? " 'unsafe-eval'" : ""}`,
    // Inline style attributes are used by a few components; styles cannot run code.
    "style-src 'self' 'unsafe-inline'",
    `img-src 'self' data: blob: ${storage}`,
    "font-src 'self'",
    `connect-src 'self' ${storage}`,
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
    ...(dev ? [] : ["upgrade-insecure-requests"]),
  ].join("; ");
}

/** Headers that are the same on every response. */
export function staticSecurityHeaders(production: boolean): { key: string; value: string }[] {
  return [
    { key: "X-Content-Type-Options", value: "nosniff" },
    { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
    { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), payment=()" },
    { key: "X-Frame-Options", value: "DENY" },
    ...(production ? [{ key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains" }] : []),
  ];
}
