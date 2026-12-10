/** Shared API origin for server components and the Next.js proxy. */
export const API_URL = (process.env.MEHFLIX_API_URL ?? "http://localhost:4000").replace(/\/$/, "");
