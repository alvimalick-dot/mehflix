import express, { Express } from "express";
import cors from "cors";
import helmet from "helmet";
import pinoHttp from "pino-http";

import { corsOrigins, env } from "./config/env";
import { logger } from "./lib/logger";
import { errorHandler, notFoundHandler } from "./middleware/errorHandler";
import { apiLimiter, authLimiter } from "./middleware/rateLimit";

import authRoutes from "./modules/auth/auth.routes";
import vendorRoutes from "./modules/vendors/vendor.routes";
import adminRoutes from "./modules/admin/admin.routes";
import planRoutes from "./modules/plans/plan.routes";
import teamRoutes from "./modules/team/team.routes";
import eventRoutes from "./modules/events/event.routes";
import bookingRoutes from "./modules/bookings/booking.routes";
import notificationRoutes from "./modules/notifications/notification.routes";
import conversationRoutes from "./modules/messaging/messaging.routes";
import reviewRoutes from "./modules/reviews/reviews.routes";
import paymentRoutes from "./modules/payments/payments.routes";
import disputeRoutes from "./modules/disputes/disputes.routes";
import configRoutes from "./modules/config/config.routes";
import subscriptionRoutes from "./modules/subscriptions/subscription.routes";
import vendorRequestRoutes from "./modules/vendor-requests/vendor-request.routes";

export function createApp(): Express {
  const app = express();

  app.use(helmet());
  app.use(cors({ origin: corsOrigins.length ? corsOrigins : true, credentials: true }));
  app.use(express.json({ limit: "1mb" }));

  if (env.NODE_ENV !== "test") {
    app.use(pinoHttp({ logger }));
  }

  app.use(apiLimiter);

  app.get("/health", (_req, res) => {
    res.json({ status: "ok", time: new Date().toISOString() });
  });

  app.use("/api/auth", authLimiter, authRoutes);
  app.use("/api/vendors", vendorRoutes);
  app.use("/api/vendor", vendorRequestRoutes);
  app.use("/api/events", eventRoutes);
  app.use("/api/bookings", bookingRoutes);
  app.use("/api/notifications", notificationRoutes);
  app.use("/api/conversations", conversationRoutes);
  app.use("/api/reviews", reviewRoutes);
  app.use("/api/payments", paymentRoutes);
  app.use("/api/disputes", disputeRoutes);
  app.use("/api/subscriptions", subscriptionRoutes);
  app.use("/api/config", configRoutes);
  app.use("/api/admin", adminRoutes);
  app.use("/api/plans", planRoutes);
  app.use("/api/team", teamRoutes);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
