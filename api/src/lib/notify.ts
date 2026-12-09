import { Resend } from "resend";
import { Prisma } from "@prisma/client";
import { prisma } from "../config/prisma";
import { env } from "../config/env";
import { logger } from "./logger";

const resend = env.RESEND_API_KEY ? new Resend(env.RESEND_API_KEY) : null;

export interface NotifyInput {
  userId: string;
  type: string;
  payload?: Record<string, unknown>;
  email?: { to: string; subject: string; html: string };
  whatsapp?: { phone: string; message: string };
}

export async function notify(input: NotifyInput): Promise<void> {
  await prisma.notification.create({
    data: {
      userId: input.userId,
      type: input.type,
      payload: (input.payload ?? {}) as Prisma.InputJsonValue,
    },
  });

  if (input.email && resend) {
    resend.emails
      .send({
        from: env.RESEND_FROM,
        to: input.email.to,
        subject: input.email.subject,
        html: input.email.html,
      })
      .catch((err: unknown) => logger.error({ err }, "email delivery failed"));
  }

  if (input.whatsapp) {
    const link = `${env.WHATSAPP_LINK_BASE}/${input.whatsapp.phone.replace(/\D/g, "")}?text=${encodeURIComponent(input.whatsapp.message)}`;
    logger.debug({ link }, "whatsapp deep link");
  }
}

export async function notifyMany(inputs: NotifyInput[]): Promise<void> {
  await Promise.all(inputs.map(notify));
}
