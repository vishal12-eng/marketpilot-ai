import { z } from "zod";

export const signupSchema = z.object({
  email: z.string().trim().email("Please enter a valid email address."),
  password: z
    .string()
    .min(8, "Password must be at least 8 characters.")
    .max(128, "Password is too long."),
  fullName: z.string().trim().min(2, "Full name must be at least 2 characters.").max(100),
});

export const loginSchema = z.object({
  email: z.string().trim().email("Please enter a valid email address."),
  password: z.string().min(1, "Password is required."),
});

export const forgotPasswordSchema = z.object({
  email: z.string().trim().email("Please enter a valid email address."),
});

export const resetPasswordSchema = z.object({
  token: z.string().min(12, "Invalid reset token."),
  password: z.string().min(8, "Password must be at least 8 characters.").max(128),
});

export const onboardingSchema = z.object({
  fullName: z.string().trim().min(2).max(100),
  username: z
    .string()
    .trim()
    .min(3, "Username must be at least 3 characters.")
    .max(32)
    .regex(/^[a-zA-Z0-9_]+$/, "Username may only contain letters, numbers, and underscores."),
  country: z.string().trim().min(2).max(80),
  experienceLevel: z.enum(["Beginner", "Intermediate", "Advanced"]),
  preferredPlatforms: z.array(z.enum(["Polymarket", "Kalshi"])).min(1),
  interests: z
    .array(
      z.enum([
        "Politics",
        "Economics",
        "Technology",
        "Sports",
        "Finance",
        "Science",
        "Other",
      ])
    )
    .min(1),
  researchPreferences: z
    .object({
      focus: z.enum(["balanced", "conservative", "data-heavy"]).default("balanced"),
      emailDigest: z.boolean().default(true),
      requireHighConfidence: z.boolean().default(true),
    })
    .optional(),
});

export const analyzeInputSchema = z.object({
  inputMode: z.enum(["screenshot", "url", "search", "provider"]),
  marketId: z.string().optional().nullable(),
  marketUrl: z.string().url().optional().nullable(),
  marketTitle: z.string().trim().min(3).max(300),
  marketQuestion: z.string().trim().min(3).max(500),
  platform: z.string().trim().max(40).default("unknown"),
  category: z.string().trim().max(60).default("Other"),
  yesPrice: z.number().min(0).max(1).nullable().optional(),
  noPrice: z.number().min(0).max(1).nullable().optional(),
  expirationDate: z.string().nullable().optional(),
  resolutionCriteria: z.string().max(1500).optional().default(""),
  screenshotPath: z.string().max(400).nullable().optional(),
  clarificationNotes: z.string().max(1000).optional().default(""),
});

export const paperTradeSchema = z.object({
  marketId: z.string().optional().nullable(),
  marketTitle: z.string().trim().min(3).max(300),
  platform: z.string().trim().max(40).default("polymarket"),
  side: z.enum(["YES", "NO"]),
  amountUsd: z.number().positive("Amount must be positive.").max(100000),
  entryPrice: z.number().gt(0.01).lt(0.99),
});

export const closePositionSchema = z.object({
  positionId: z.string().min(1),
  exitPrice: z.number().gt(0.001).lt(0.999).optional(),
});

export const coachMessageSchema = z.object({
  message: z.string().trim().min(2, "Message cannot be empty.").max(2000),
  analysisId: z.string().optional().nullable(),
  topic: z.string().trim().max(80).default("general"),
});

export const profileUpdateSchema = z.object({
  fullName: z.string().trim().min(2).max(100),
  username: z
    .string()
    .trim()
    .min(3)
    .max(32)
    .regex(/^[a-zA-Z0-9_]+$/)
    .optional(),
  country: z.string().trim().min(2).max(80),
  experienceLevel: z.enum(["Beginner", "Intermediate", "Advanced"]),
  preferredPlatforms: z.array(z.string()).default([]),
  interests: z.array(z.string()).default([]),
  researchPreferences: z.record(z.string(), z.unknown()).optional(),
});

export const passwordChangeSchema = z.object({
  currentPassword: z.string().min(1),
  newPassword: z.string().min(8).max(128),
});
