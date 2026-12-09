import { RequestHandler } from "express";
import { ZodTypeAny } from "zod";

export const validateBody = (schema: ZodTypeAny): RequestHandler => {
  return (req, _res, next) => {
    const result = schema.safeParse(req.body);
    if (!result.success) { next(result.error); return; }
    req.body = result.data;
    next();
  };
};

export const validateQuery = (schema: ZodTypeAny): RequestHandler => {
  return (req, _res, next) => {
    const result = schema.safeParse(req.query);
    if (!result.success) { next(result.error); return; }
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    (req as any).query = result.data;
    next();
  };
};

export const validateParams = (schema: ZodTypeAny): RequestHandler => {
  return (req, _res, next) => {
    const result = schema.safeParse(req.params);
    if (!result.success) { next(result.error); return; }
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    (req as any).params = result.data;
    next();
  };
};
