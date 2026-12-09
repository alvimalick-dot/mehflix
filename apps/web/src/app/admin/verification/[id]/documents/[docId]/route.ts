/**
 * Opens a private verification document: asks the API for a short-lived signed URL (reviewer / super_admin only)
 * and redirects to it. The URL is never rendered into a page, cached or logged.
 */
import { NextResponse } from "next/server";
import { api, ApiError } from "@/lib/api/client";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const PRIVATE_HEADERS = {
  "Cache-Control": "no-store, private",
  "Referrer-Policy": "no-referrer",
  "X-Robots-Tag": "noindex",
};

function problem(status: number, message: string) {
  return new NextResponse(message, { status, headers: { ...PRIVATE_HEADERS, "Content-Type": "text/plain; charset=utf-8" } });
}

export async function GET(_req: Request, ctx: { params: Promise<{ id: string; docId: string }> }) {
  const { id, docId } = await ctx.params;
  if (!UUID.test(id) || !UUID.test(docId)) return problem(404, "Document not found.");

  try {
    const res = await api<{ url?: string; signedUrl?: string }>(
      `/api/admin/vendors/${id}/documents/${docId}/url`,
      { auth: "required" },
    );
    const url = res?.url ?? res?.signedUrl;
    if (!url || !/^https?:\/\//.test(url)) return problem(502, "The document link couldn't be created. Try again.");
    return NextResponse.redirect(url, { status: 303, headers: PRIVATE_HEADERS });
  } catch (err) {
    if (err instanceof ApiError) {
      if (err.status === 401) return problem(401, "Sign in again to open this document.");
      if (err.status === 403) return problem(403, "Your account needs the reviewer or super admin role to open documents.");
      if (err.status === 404) return problem(404, "Document not found.");
      if (err.isNetwork) return problem(503, "Can’t reach Mehflix right now. Try again in a moment.");
    }
    return problem(502, "The document link couldn't be created. Try again.");
  }
}
