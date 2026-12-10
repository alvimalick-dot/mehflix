import { Resend } from "resend";
import { Prisma } from "@prisma/client";
import { prisma } from "../config/prisma";
import { env } from "../config/env";
import { logger } from "./logger";
import { NOTICE_COPY } from "@mehflix/shared";

const resend = env.RESEND_API_KEY ? new Resend(env.RESEND_API_KEY) : null;
const PUSH_NOTIFICATION_TYPES = new Set([
  "plan.proposal_ready",
  "plan.message",
  "plan.booked",
  "plan.event_manager",
  "plan.completed",
]);
const EXPO_PUSH_URL = "https://exp.host/--/api/v2/push/send";
const EXPO_PUSH_BATCH_SIZE = 100;
const PLAN_ID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export type ExpoPushMessage = {
  to: string;
  sound: "default";
  title: string;
  body: string;
  data: { type: string; planId?: string };
};

type ExpoPushTicket = {
  status?: string;
  details?: { error?: string };
};

export function buildExpoPushMessages(
  tokens: string[],
  type: string,
  payload: Record<string, unknown> = {},
): ExpoPushMessage[] {
  if (!PUSH_NOTIFICATION_TYPES.has(type)) return [];
  const copy = NOTICE_COPY[type];
  if (!copy) return [];
  const planId = typeof payload.planId === "string" && PLAN_ID_PATTERN.test(payload.planId)
    ? payload.planId
    : undefined;
  const data = { type, ...(planId ? { planId } : {}) };
  return tokens.map((to) => ({
    to,
    sound: "default",
    title: copy.title,
    body: copy.body ?? "Open Mehflix to see the update.",
    data,
  }));
}

export async function sendExpoPushMessages(
  messages: ExpoPushMessage[],
  fetcher: typeof fetch = fetch,
): Promise<{ deliveredTokens: string[]; invalidTokens: string[] }> {
  const deliveredTokens: string[] = [];
  const invalidTokens: string[] = [];
  for (let offset = 0; offset < messages.length; offset += EXPO_PUSH_BATCH_SIZE) {
    const batch = messages.slice(offset, offset + EXPO_PUSH_BATCH_SIZE);
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 8_000);
    try {
      const response = await fetcher(EXPO_PUSH_URL, {
        method: "POST",
        headers: {
          Accept: "application/json",
          "Content-Type": "application/json",
          "Accept-Encoding": "gzip, deflate",
        },
        body: JSON.stringify(batch),
        signal: controller.signal,
      });
      if (!response.ok) throw new Error(`Expo returned HTTP ${response.status}`);
      const result = await response.json() as { data?: ExpoPushTicket[] | ExpoPushTicket };
      const tickets = Array.isArray(result.data) ? result.data : result.data ? [result.data] : [];
      tickets.forEach((ticket, index) => {
        const token = batch[index]?.to;
        if (!token) return;
        if (ticket.status === "ok") deliveredTokens.push(token);
        else if (ticket.details?.error === "DeviceNotRegistered") invalidTokens.push(token);
        else logger.warn({ type: "expo_push_ticket_error", error: ticket.details?.error }, "push ticket rejected");
      });
    } finally {
      clearTimeout(timeout);
    }
  }
  return { deliveredTokens, invalidTokens };
}

async function deliverPush(userId: string, type: string, payload: Record<string, unknown>, notificationId: string) {
  if (!PUSH_NOTIFICATION_TYPES.has(type)) return;
  try {
    const devices = await prisma.notificationDevice.findMany({
      where: { userId },
      select: { token: true },
    });
    if (!devices.length) return;
    const messages = buildExpoPushMessages(devices.map((device) => device.token), type, payload);
    const result = await sendExpoPushMessages(messages);
    if (result.invalidTokens.length) {
      await prisma.notificationDevice.deleteMany({ where: { token: { in: result.invalidTokens } } });
    }
    if (result.deliveredTokens.length) {
      await prisma.notification.updateMany({
        where: { id: notificationId },
        data: { deliveredPushAt: new Date() },
      });
    }
  } catch (err) {
    logger.error({ err, type }, "push notification delivery failed");
  }
}

export interface NotifyInput {
  userId: string;
  type: string;
  payload?: Record<string, unknown>;
  email?: { to: string; subject: string; html: string };
  whatsapp?: { phone: string; message: string };
}

export async function notify(input: NotifyInput): Promise<void> {
  const notification = await prisma.notification.create({
    data: {
      userId: input.userId,
      type: input.type,
      payload: (input.payload ?? {}) as Prisma.InputJsonValue,
    },
  });

  if (PUSH_NOTIFICATION_TYPES.has(input.type)) {
    void deliverPush(input.userId, input.type, input.payload ?? {}, notification.id);
  }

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
