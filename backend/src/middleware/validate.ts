import type { Request } from "express";
import type { ZodTypeAny, z } from "zod";
import { AppError } from "../utils/errors.js";

export function parse<T extends ZodTypeAny>(schema: T, data: unknown): z.infer<T> {
  const r = schema.safeParse(data);
  if (!r.success) {
    throw new AppError(400, "VALIDATION_ERROR", "Some fields are invalid", r.error.issues.map((i) => ({ path: i.path.join("."), message: i.message })));
  }
  return r.data;
}
export const body = <T extends ZodTypeAny>(req: Request, schema: T): z.infer<T> => parse(schema, req.body);
export const query = <T extends ZodTypeAny>(req: Request, schema: T): z.infer<T> => parse(schema, req.query);
