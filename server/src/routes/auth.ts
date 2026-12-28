import { Router } from "express";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { rateLimit } from "express-rate-limit";
import {
  loginSchema,
  registerSchema,
  type AuthResponse,
  type LoginInput,
  type RegisterInput,
} from "@gantt/shared";
import { config } from "../config.js";
import { prisma } from "../db.js";
import { authenticate, requireUserId } from "../middleware/auth.js";
import { ApiError, isUniqueConstraintError } from "../middleware/error.js";
import { validateBody } from "../middleware/validate.js";
import { toUserDto } from "../services/snapshot.js";

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 30,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  handler: (_req, res) => {
    res.status(429).json({
      error: {
        code: "TOO_MANY_REQUESTS",
        message: "Terlalu banyak percobaan. Coba lagi beberapa saat lagi.",
        details: {},
      },
    });
  },
});

function signToken(userId: string): string {
  return jwt.sign({ sub: userId }, config.jwtSecret, {
    expiresIn: config.jwtExpiresInSeconds,
  });
}

export const authRouter = Router();

authRouter.post(
  "/auth/register",
  authLimiter,
  validateBody(registerSchema),
  async (req, res) => {
    const input = req.body as RegisterInput;
    const passwordHash = await bcrypt.hash(input.password, 10);

    try {
      const user = await prisma.user.create({
        data: { name: input.name, email: input.email, passwordHash },
      });
      const body: AuthResponse = {
        token: signToken(user.id),
        user: toUserDto(user),
      };
      res.status(201).json(body);
    } catch (error) {
      if (isUniqueConstraintError(error)) {
        throw new ApiError(409, "EMAIL_ALREADY_USED", "Email sudah terdaftar");
      }
      throw error;
    }
  },
);

authRouter.post(
  "/auth/login",
  authLimiter,
  validateBody(loginSchema),
  async (req, res) => {
    const input = req.body as LoginInput;
    const user = await prisma.user.findUnique({ where: { email: input.email } });
    const passwordMatches = user
      ? await bcrypt.compare(input.password, user.passwordHash)
      : false;

    if (!user || !passwordMatches) {
      throw new ApiError(401, "INVALID_CREDENTIALS", "Email atau password salah");
    }

    const body: AuthResponse = {
      token: signToken(user.id),
      user: toUserDto(user),
    };
    res.json(body);
  },
);

authRouter.get("/auth/me", authenticate, async (req, res) => {
  const userId = requireUserId(req);
  const user = await prisma.user.findUnique({ where: { id: userId } });
  if (!user) {
    throw new ApiError(401, "UNAUTHORIZED", "Sesi tidak valid atau sudah kedaluwarsa");
  }
  res.json(toUserDto(user));
});
