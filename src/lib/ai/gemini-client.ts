import { generateText, Output } from "ai";
import { z } from "zod";
import { getAiProviderConfig } from "@/lib/env";

export class AiUnconfiguredError extends Error {
  constructor() {
    super(
      "Gemini / Vercel AI Gateway credentials are not configured on the server. Set GEMINI_API_KEY or AI_GATEWAY_API_KEY (or Vercel OIDC) to run live AI vision and probability analysis."
    );
    this.name = "AiUnconfiguredError";
  }
}

function extractJsonBlock(text: string): unknown {
  const cleaned = text
    .trim()
    .replace(/^```json\s*/i, "")
    .replace(/^```\s*/i, "")
    .replace(/\s*```$/, "");
  return JSON.parse(cleaned);
}

export async function generateStructuredWithGemini<T extends z.ZodTypeAny>(params: {
  schema: T;
  system: string;
  prompt: string;
  image?: { buffer: Buffer; mimeType: string };
}): Promise<{ data: z.infer<T>; modelUsed: string; tokensUsed: number }> {
  const config = getAiProviderConfig();
  if (!config.mode || !config.apiKey) {
    throw new AiUnconfiguredError();
  }

  if (config.mode === "ai_gateway") {
    const contentParts: Array<
      | { type: "text"; text: string }
      | { type: "file"; mediaType: string; data: Buffer }
    > = [{ type: "text", text: params.prompt }];

    if (params.image) {
      contentParts.push({
        type: "file",
        mediaType: params.image.mimeType,
        data: params.image.buffer,
      });
    }

    const result = await generateText({
      model: config.model,
      system: params.system,
      output: Output.object({ schema: params.schema }),
      messages: [
        {
          role: "user",
          content: contentParts,
        },
      ],
    });

    const tokens =
      (result.usage?.inputTokens ?? 0) + (result.usage?.outputTokens ?? 0);

    return {
      data: params.schema.parse(result.output),
      modelUsed: config.model,
      tokensUsed: tokens,
    };
  }

  // Direct Google Gemini REST v1beta API
  const parts: Array<Record<string, unknown>> = [
    { text: `${params.system}\n\n${params.prompt}\n\nRespond ONLY with valid JSON matching the requested schema.` },
  ];

  if (params.image) {
    parts.push({
      inline_data: {
        mime_type: params.image.mimeType,
        data: params.image.buffer.toString("base64"),
      },
    });
  }

  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
    config.model
  )}:generateContent?key=${encodeURIComponent(config.apiKey)}`;

  const res = await fetch(endpoint, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      contents: [{ role: "user", parts }],
      generationConfig: {
        temperature: 0.2,
        responseMimeType: "application/json",
      },
    }),
    signal: AbortSignal.timeout(25000),
  });

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Gemini API error (${res.status}): ${errText.slice(0, 220)}`);
  }

  const json = (await res.json()) as {
    candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
    usageMetadata?: { totalTokenCount?: number };
  };

  const rawText = json.candidates?.[0]?.content?.parts?.[0]?.text;
  if (!rawText) {
    throw new Error("Gemini returned an empty response.");
  }

  const parsed = params.schema.parse(extractJsonBlock(rawText));
  return {
    data: parsed,
    modelUsed: config.model,
    tokensUsed: json.usageMetadata?.totalTokenCount ?? 0,
  };
}

export async function generateChatTextWithGemini(params: {
  system: string;
  messages: Array<{ role: "user" | "assistant"; content: string }>;
}): Promise<{ text: string; modelUsed: string; tokensUsed: number }> {
  const config = getAiProviderConfig();
  if (!config.mode || !config.apiKey) {
    throw new AiUnconfiguredError();
  }

  if (config.mode === "ai_gateway") {
    const result = await generateText({
      model: config.model,
      system: params.system,
      messages: params.messages,
    });
    return {
      text: result.text,
      modelUsed: config.model,
      tokensUsed:
        (result.usage?.inputTokens ?? 0) + (result.usage?.outputTokens ?? 0),
    };
  }

  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
    config.model
  )}:generateContent?key=${encodeURIComponent(config.apiKey)}`;

  const contents = params.messages.map((m) => ({
    role: m.role === "assistant" ? "model" : "user",
    parts: [{ text: m.content }],
  }));

  const res = await fetch(endpoint, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      systemInstruction: { parts: [{ text: params.system }] },
      contents,
      generationConfig: { temperature: 0.35 },
    }),
    signal: AbortSignal.timeout(20000),
  });

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Gemini API error (${res.status}): ${errText.slice(0, 220)}`);
  }

  const json = (await res.json()) as {
    candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
    usageMetadata?: { totalTokenCount?: number };
  };

  const text = json.candidates?.[0]?.content?.parts?.[0]?.text?.trim();
  if (!text) {
    throw new Error("Gemini returned an empty response.");
  }

  return {
    text,
    modelUsed: config.model,
    tokensUsed: json.usageMetadata?.totalTokenCount ?? 0,
  };
}
