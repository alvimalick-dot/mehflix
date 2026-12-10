import pino from "pino";
import { env } from "../config/env";

export const logger = pino({
  level: env.NODE_ENV === "production" ? "info" : "debug",
  ...(env.NODE_ENV !== "production" && {
    transport: { target: "pino-pretty", options: { colorize: true } },
  }),
  // Never write tokens, cookies, shared secrets or passwords to the logs.
  redact: ["req.headers.authorization", "req.headers.cookie", 'req.headers["x-mehflix-proxy-key"]', "body.password"],
});
