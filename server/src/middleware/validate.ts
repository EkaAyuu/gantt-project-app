import type { Request, RequestHandler } from "express";
import type { ZodType } from "zod";
import { ApiError } from "./error.js";

/** Ambil parameter rute yang wajib ada (mis. `:id`). */
export function requireParam(req: Request, name: string): string {
  const value = req.params[name];
  if (typeof value !== "string" || value === "") {
    throw new ApiError(400, "INVALID_PATH", `Parameter ${name} tidak valid`);
  }
  return value;
}

/** Validasi `req.body` dengan skema zod; hasil parse menggantikan body asli. */
export function validateBody(schema: ZodType): RequestHandler {
  return (req, _res, next) => {
    const result = schema.safeParse(req.body);
    if (!result.success) {
      const details = result.error.issues.map((issue) => ({
        path: issue.path.join("."),
        message: issue.message,
      }));
      next(
        new ApiError(400, "VALIDATION_ERROR", "Data yang dikirim tidak valid", details),
      );
      return;
    }
    req.body = result.data;
    next();
  };
}
