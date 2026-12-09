import { Request, RequestHandler } from "express";
import type { Role } from "@prisma/client";
import { prisma } from "../config/prisma";
import { verifyAccessToken } from "../lib/jwt";
import { ForbiddenError, UnauthorizedError } from "../lib/errors";
import { asyncHandler } from "../lib/asyncHandler";

export interface AuthContext {
  authUserId: string;
  userId: string;
  email: string;
  roles: Role[];
}

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      auth?: AuthContext;
    }
  }
}

export const authenticate: RequestHandler = asyncHandler(async (req, _res, next) => {
  const header = req.headers.authorization;
  if (!header || !header.startsWith("Bearer ")) {
    throw new UnauthorizedError("Missing bearer token.");
  }

  const claims = await verifyAccessToken(header.slice(7));

  const user = await prisma.user.findUnique({
    where: { authUserId: claims.sub },
    include: { roles: true },
  });

  if (!user) {
    throw new UnauthorizedError("Account is not provisioned.");
  }
  if (user.status !== "active") {
    throw new ForbiddenError("Account is suspended or deleted.");
  }

  req.auth = {
    authUserId: claims.sub,
    userId: user.id,
    email: user.email,
    roles: user.roles.map((r) => r.role),
  };

  next();
});

export function requireRole(...roles: Role[]): RequestHandler {
  return (req: Request, _res, next) => {
    const auth = req.auth;
    if (!auth) {
      next(new UnauthorizedError());
      return;
    }
    const allowed = roles.some((role) => auth.roles.includes(role));
    if (!allowed) {
      next(new ForbiddenError("You do not have permission to perform this action."));
      return;
    }
    next();
  };
}
