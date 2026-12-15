import { z } from "zod";

export const registrationSchema = z.object({
  email: z.string().trim().email().max(320),
  password: z.string().min(12).max(128),
  name: z.string().trim().min(1).max(100),
  institutionName: z.string().trim().min(1).max(160)
});

export const loginSchema = z.object({
  email: z.string().trim().email().max(320),
  password: z.string().min(1).max(128),
  institutionId: z.string().min(1).optional(),
  client: z.enum(["web", "native"]).optional()
});

export const emailSchema = z.object({
  email: z.string().trim().email().max(320)
});

export const tokenSchema = z.object({
  token: z.string().regex(/^[A-Za-z0-9_-]{43}$/)
});

export const passwordResetSchema = z.object({
  token: z.string().regex(/^[A-Za-z0-9_-]{43}$/),
  password: z.string().min(12).max(128)
});
