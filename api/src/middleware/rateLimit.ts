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

/** The request carries the website's shared key (MEHFLIX_PROXY_KEY = WEB_PROXY_KEY). */
export function fromWebsite(req: Request, proxyKey: string | undefined = env.WEB_PROXY_KEY): boolean {
  const sentKey = req.header("x-mehflix-proxy-key");
  return Boolean(proxyKey && sentKey && sameSecret(sentKey, proxyKey));
}

/**
 * A cached public read made by the website server on behalf of all visitors (key, but no
 * visitor IP and no login). Per-visitor limits don't apply: the website's cache absorbs
 * the traffic, and limiting it would block every visitor at once.
 */
export function websiteSharedRead(req: Request, proxyKey: string | undefined = env.WEB_PROXY_KEY): boolean {
  return req.method === "GET" && !req.header("x-mehflix-client-ip") && !req.headers.authorization && fromWebsite(req, proxyKey);
}

/**
 * The caller's IP. The website calls the API from its own server for every visitor, so it
 * forwards the visitor's IP with a shared key; the header is ignored without the right key.
 */
export function clientIp(req: Request, proxyKey: string | undefined = env.WEB_PROXY_KEY): string {
  const sentKey = req.header("x-mehflix-proxy-key");
  const forwarded = req.header("x-mehflix-client-ip")?.trim();
  if (sentKey && forwarded && isIP(forwarded) && fromWebsite(req, proxyKey)) return forwarded;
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

/** After authenticate(): one bucket per verified account, however many tokens it refreshes. */
export function accountKey(req: Request): string {
  return req.auth?.userId ? `u:${req.auth.userId}` : rateLimitKey(req);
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

/**
 * Per-minute budget. Every page the website renders checks the session (/auth/me) and
 * loads its data with the visitor's token, so one fast-clicking user spends several
 * calls per click; the website gets a larger budget per user than a direct caller.
 */
export const API_LIMIT_DIRECT = 120;
export const API_LIMIT_WEBSITE = 600;
export function apiLimitFor(req: Request, proxyKey: string | undefined = env.WEB_PROXY_KEY): number {
  return fromWebsite(req, proxyKey) ? API_LIMIT_WEBSITE : API_LIMIT_DIRECT;
}

export const apiLimiter = rateLimit({
  windowMs: 60 * 1000,
  limit: (req) => apiLimitFor(req),
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: rateLimitKey,
  skip: (req) => websiteSharedRead(req),
  message: { error: "Too many requests." },
});

/** Vendor search: scrapers and scripts calling the API directly. */
export const searchLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 60,
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: rateLimitKey,
  skip: (req) => websiteSharedRead(req),
  message: { error: "Too many searches. Please wait a minute and try again." },
});

/** Sending a plan to the team: a person sends a handful a day, not dozens an hour. */
export const planSubmitLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  max: 10,
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: accountKey,
  message: { error: "You've sent a lot of plans in the last hour. Please wait before sending another." },
});

/** Messages and counter-offers to the team, per signed-in person. */
export const planChatLimiter = rateLimit({
  windowMs: 10 * 60 * 1000,
  max: 30,
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: accountKey,
  message: { error: "You're sending messages too quickly. Please wait a few minutes." },
});
