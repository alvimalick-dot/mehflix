import { createPublicKey, type JsonWebKey } from "node:crypto";
import jwt from "jsonwebtoken";
import { env } from "../config/env";
import { UnauthorizedError } from "./errors";

export interface SupabaseJwtClaims {
  sub: string;
  email?: string;
  phone?: string;
  role?: string;
  aud?: string | string[];
  iss?: string;
  exp?: number;
  iat?: number;
  session_id?: string;
  user_metadata?: Record<string, unknown>;
  app_metadata?: Record<string, unknown>;
}

interface JwtHeader {
  alg?: string;
  kid?: string;
  typ?: string;
}

interface JwkSetKey {
  kty: string;
  kid?: string;
  alg?: string;
  use?: string;
  n?: string;
  e?: string;
  crv?: string;
  x?: string;
  y?: string;
}

interface JwksResponse {
  keys: JwkSetKey[];
}

interface CachedKey {
  pem: string;
  expiresAt: number;
}

const JWKS_TTL_MS = 10 * 60 * 1000;
const keyCache = new Map<string, CachedKey>();

function readHeader(token: string): JwtHeader {
  const parts = token.split(".");
  if (parts.length !== 3 || !parts[0]) {
    throw new UnauthorizedError("Malformed token.");
  }
  try {
    const json = Buffer.from(parts[0], "base64url").toString("utf8");
    return JSON.parse(json) as JwtHeader;
  } catch {
    throw new UnauthorizedError("Malformed token header.");
  }
}

async function fetchJwks(): Promise<JwksResponse> {
  const base = env.SUPABASE_URL.replace(/\/$/, "");
  const response = await fetch(`${base}/auth/v1/.well-known/jwks.json`);
  if (!response.ok) {
    throw new UnauthorizedError("Unable to load token signing keys.");
  }
  return (await response.json()) as JwksResponse;
}

/** Unknown key ids refetch the key set at most this often (a made-up kid must not hammer Supabase). */
const JWKS_REFETCH_MIN_MS = 30 * 1000;
let lastJwksFetch = 0;

async function getSigningKeyPem(kid: string): Promise<string> {
  const now = Date.now();
  const cached = keyCache.get(kid);
  if (cached && cached.expiresAt > now) {
    return cached.pem;
  }
  if (!cached && now - lastJwksFetch < JWKS_REFETCH_MIN_MS) {
    throw new UnauthorizedError("Unknown token signing key.");
  }

  lastJwksFetch = now;
  const jwks = await fetchJwks();
  const jwk = jwks.keys.find((key) => key.kid === kid && key.use !== "enc");
  if (!jwk) {
    throw new UnauthorizedError("Unknown token signing key.");
  }

  const publicKey = createPublicKey({ key: jwk as unknown as JsonWebKey, format: "jwk" });
  const exported = publicKey.export({ type: "spki", format: "pem" });
  const pem = typeof exported === "string" ? exported : exported.toString("utf8");

  keyCache.set(kid, { pem, expiresAt: now + JWKS_TTL_MS });
  return pem;
}

function assertClaims(decoded: string | jwt.JwtPayload): SupabaseJwtClaims {
  if (typeof decoded === "string" || typeof decoded.sub !== "string") {
    throw new UnauthorizedError("Invalid token payload.");
  }
  return decoded as SupabaseJwtClaims;
}

function verifyHs256(token: string): SupabaseJwtClaims {
  try {
    const decoded = jwt.verify(token, env.SUPABASE_JWT_SECRET, { algorithms: ["HS256"] });
    return assertClaims(decoded);
  } catch {
    throw new UnauthorizedError("Invalid or expired token.");
  }
}

function verifyAsymmetric(
  token: string,
  pem: string,
  alg: "ES256" | "RS256",
): SupabaseJwtClaims {
  try {
    const decoded = jwt.verify(token, pem, { algorithms: [alg] });
    return assertClaims(decoded);
  } catch {
    throw new UnauthorizedError("Invalid or expired token.");
  }
}

export async function verifyAccessToken(token: string): Promise<SupabaseJwtClaims> {
  const header = readHeader(token);

  if (header.alg === "HS256") {
    return verifyHs256(token);
  }

  if (header.alg === "ES256" || header.alg === "RS256") {
    if (!header.kid) {
      throw new UnauthorizedError("Token is missing a key id.");
    }
    const pem = await getSigningKeyPem(header.kid);
    return verifyAsymmetric(token, pem, header.alg);
  }

  throw new UnauthorizedError("Unsupported token algorithm.");
}
