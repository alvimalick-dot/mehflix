import { createHash, timingSafeEqual } from "node:crypto";
import { isIP } from "node:net";
import type { Request } from "express";
import rateLimit, { ipKeyGenerator } from "express-rate-limit";
import { env } from "../config/env";

function sameSecret(a: string, b: string): boolean {
  const x = createHash("sha256").update(a).digest();
  const y = createHash("sha256").update(b).digest();
  return timingSafeEqual(x, y);
}

/**
 * The caller's IP. The website calls the API from its own server for every visitor, so it
 * forwards the visitor's IP with a shared key; the header is ignored without the right key.
 */
export function clientIp(req: Request, proxyKey: string | undefined = env.WEB_PROXY_KEY): string {
  const sentKey = req.header("x-mehflix-proxy-key");
  const forwarded = req.header("x-mehflix-client-ip")?.trim();
  if (proxyKey && sentKey && forwarded && isIP(forwarded) && sameSecret(sentKey, proxyKey)) return forwarded;
  return req.ip ?? "unknown";
}

/**
 * Bucket key for a request: a signed-in caller gets a bucket per access token, so people
 * behind one address (an office, a mobile carrier, or the website's server) don't share a
 * limit. Everyone else is limited by IP. A made-up token only buys its own bucket; the
 * request is still refused by authenticate().
 */
export function rateLimitKey(req: Request): string {
  const header = req.headers.authorization;
  if (header?.startsWith("Bearer ") && header.length > 20) {
    return `t:${createHash("sha256").update(header.slice(7)).digest("base64url").slice(0, 32)}`;
  }
  return `ip:${ipKeyGenerator(clientIp(req))}`;
}

/** Sign-in, sign-up and OTP: per client IP, never per token. */
export const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: env.AUTH_RATE_LIMIT_MAX,
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: (req) => `ip:${ipKeyGenerator(clientIp(req))}`,
  message: { error: "Too many requests, please try again later." },
});

export const uploadLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  max: 30,
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: rateLimitKey,
  message: { error: "Upload limit reached, please try again later." },
});

export const apiLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 120,
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: rateLimitKey,
  message: { error: "Too many requests." },
});
