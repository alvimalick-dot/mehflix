import { prisma } from "../config/prisma";
import { Prisma } from "@prisma/client";

export async function audit(
  actorUserId: string | null,
  action: string,
  targetType: string,
  targetId: string,
  diff?: Record<string, unknown>,
  meta?: { ip?: string; userAgent?: string },
): Promise<void> {
  await prisma.auditLog.create({
    data: {
      actorUserId,
      action,
      targetType,
      targetId,
      diff: (diff ?? {}) as Prisma.InputJsonValue,
      ip: meta?.ip ?? null,
      userAgent: meta?.userAgent ?? null,
    },
  });
}
