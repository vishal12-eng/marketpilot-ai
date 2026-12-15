import crypto from "crypto";
import fs from "fs";
import os from "os";
import path from "path";
import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth/session";
import { AiUnconfiguredError } from "@/lib/ai/gemini-client";
import { extractMarketFromScreenshot } from "@/lib/ai/analyzer";
import { checkRateLimit, getClientIp } from "@/lib/security/rate-limit";
import { isSupabaseConfigured } from "@/lib/env";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";

const MAX_BYTES = 5 * 1024 * 1024; // 5 MB
const ALLOWED_TYPES = new Set([
  "image/png",
  "image/jpeg",
  "image/jpg",
  "image/webp",
]);

function hasValidImageMagicBytes(buf: Buffer, mime: string): boolean {
  if (buf.length < 12) return false;
  if (mime === "image/png") {
    return (
      buf[0] === 0x89 &&
      buf[1] === 0x50 &&
      buf[2] === 0x4e &&
      buf[3] === 0x47
    );
  }
  if (mime === "image/jpeg" || mime === "image/jpg") {
    return buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff;
  }
  if (mime === "image/webp") {
    return (
      buf.subarray(0, 4).toString("ascii") === "RIFF" &&
      buf.subarray(8, 12).toString("ascii") === "WEBP"
    );
  }
  return false;
}

export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  }

  const ip = getClientIp(request);
  const rl = checkRateLimit(`upload:${user.id}:${ip}`, 10, 60_000);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: "Upload rate limit reached. Please wait a minute." },
      { status: 429 }
    );
  }

  try {
    const formData = await request.formData();
    const file = formData.get("file");

    if (!(file instanceof File)) {
      return NextResponse.json({ error: "Screenshot image file is required." }, { status: 400 });
    }

    if (!ALLOWED_TYPES.has(file.type)) {
      return NextResponse.json(
        { error: "Only PNG, JPG, JPEG, and WEBP images are supported." },
        { status: 400 }
      );
    }

    if (file.size === 0 || file.size > MAX_BYTES) {
      return NextResponse.json(
        { error: "File size must be between 1 byte and 5 MB." },
        { status: 400 }
      );
    }

    const arrayBuffer = await file.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);

    if (!hasValidImageMagicBytes(buffer, file.type)) {
      return NextResponse.json(
        { error: "File contents do not match the declared image format." },
        { status: 400 }
      );
    }

    const ext =
      file.type === "image/png"
        ? "png"
        : file.type === "image/webp"
          ? "webp"
          : "jpg";
    const fileName = `${user.id}-${crypto.randomUUID()}.${ext}`;
    let screenshotPath = `local://${fileName}`;

    if (isSupabaseConfigured()) {
      try {
        const admin = createSupabaseAdminClient();
        await admin.storage
          .from("screenshots")
          .upload(fileName, buffer, { contentType: file.type, upsert: false });
        screenshotPath = `supabase://screenshots/${fileName}`;
      } catch {
        screenshotPath = `memory://${fileName}`;
      }
    } else {
      const baseDir =
        process.env.VERCEL || process.env.AWS_LAMBDA_FUNCTION_NAME
          ? path.join(os.tmpdir(), "marketpilot-uploads")
          : path.join(process.cwd(), "uploads");
      if (!fs.existsSync(baseDir)) fs.mkdirSync(baseDir, { recursive: true });
      fs.writeFileSync(path.join(baseDir, fileName), buffer);
      screenshotPath = `uploads/${fileName}`;
    }

    try {
      const { extraction, modelUsed } = await extractMarketFromScreenshot({
        userId: user.id,
        buffer,
        mimeType: file.type,
      });

      return NextResponse.json({
        ok: true,
        screenshotPath,
        aiConfigured: true,
        modelUsed,
        extraction,
      });
    } catch (err) {
      const msg =
        err instanceof AiUnconfiguredError
          ? err.message
          : err instanceof Error
            ? `Screenshot uploaded, but automatic AI extraction could not run: ${err.message}`
            : "Screenshot uploaded, but automatic AI extraction is unavailable.";
      return NextResponse.json({
        ok: true,
        screenshotPath,
        aiConfigured: false,
        extraction: null,
        message: msg,
      });
    }
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Screenshot upload failed." },
      { status: 400 }
    );
  }
}
