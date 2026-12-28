import type { Request, RequestHandler } from "express";
import jwt from "jsonwebtoken";
import { config } from "../config.js";
import { ApiError } from "./error.js";

/** Verifikasi `Authorization: Bearer <token>` dan isi `req.userId`. */
export const authenticate: RequestHandler = (req, _res, next) => {
  const header = req.header("authorization");
  if (!header?.startsWith("Bearer ")) {
    next(new ApiError(401, "UNAUTHORIZED", "Anda harus masuk terlebih dahulu"));
    return;
  }

  const token = header.slice("Bearer ".length).trim();
  try {
    const payload = jwt.verify(token, config.jwtSecret);
    if (typeof payload === "string" || typeof payload.sub !== "string") {
      throw new Error("Payload token tidak berisi sub");
    }
    req.userId = payload.sub;
    next();
  } catch {
    next(new ApiError(401, "UNAUTHORIZED", "Sesi tidak valid atau sudah kedaluwarsa"));
  }
};

export function requireUserId(req: Request): string {
  if (!req.userId) {
    throw new ApiError(401, "UNAUTHORIZED", "Anda harus masuk terlebih dahulu");
  }
  return req.userId;
}
