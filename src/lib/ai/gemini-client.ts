import { generateText, Output } from "ai";
import { z } from "zod";
import { getAiProviderConfig, type AiProviderConfig } from "@/lib/env";

export class AiUnconfiguredError extends Error {
  constructor() {
    super(
      "AI provider credentials are not configured on the server. Set GEMINI_API_KEY, AI_GATEWAY_API_KEY, or OPENAI_API_KEY to run live AI vision and probability analysis."
    );
    this.name = "AiUnconfiguredError";
  }
}

function formatProviderError(provider: string, status: number, rawBody: string): Error {
  try {
    const parsed = JSON.parse(rawBody) as {
      error?: { message?: string } | string;
      message?: string;
    };
    const msg =
      typeof parsed.error === "object" && parsed.error?.message
        ? parsed.error.message
        : typeof parsed.error === "string"
          ? parsed.error
          : parsed.message;
    if (msg) {
      return new Error(`${provider} (${status}): ${msg}`);
    }
  } catch {
    // Non-JSON error body
  }
  const compact = rawBody.replace(/\s+/g, " ").trim().slice(0, 180);
  return new Error(`${provider} (${status}): ${compact || "Request failed."}`);
}

function extractJsonBlock(text: string): unknown {
  const cleaned = text
    .trim()
    .replace(/^```json\s*/i, "")
    .replace(/^```\s*/i, "")
    .replace(/\s*```$/, "");
  return JSON.parse(cleaned);
}

async function callOpenAiCompatible(params: {
  config: AiProviderConfig;
  messages: Array<{ role: string; content: unknown }>;
  temperature: number;
  jsonMode: boolean;
  timeoutMs: number;
}): Promise<{ content: string; tokensUsed: number }> {
  const res = await fetch(`${params.config.baseUrl}/chat/completions`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${params.config.apiKey}`,
    },
    body: JSON.stringify({
      model: params.config.model,
      temperature: params.temperature,
      ...(params.jsonMode ? { response_format: { type: "json_object" } } : {}),
      messages: params.messages,
    }),
    signal: AbortSignal.timeout(params.timeoutMs),
  });

  if (!res.ok) {
    const errText = await res.text();
    throw formatProviderError("AI provider error", res.status, errText);
  }

  const json = (await res.json()) as {
    choices?: Array<{ message?: { content?: string } }>;
    usage?: { total_tokens?: number };
  };

  const content = json.choices?.[0]?.message?.content?.trim();
  if (!content) {
    throw new Error("AI provider returned an empty response.");
  }

  return { content, tokensUsed: json.usage?.total_tokens ?? 0 };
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
      messages: [{ role: "user", content: contentParts }],
    });

    const tokens =
      (result.usage?.inputTokens ?? 0) + (result.usage?.outputTokens ?? 0);

    return {
      data: params.schema.parse(result.output),
      modelUsed: config.model,
      tokensUsed: tokens,
    };
  }

  if (config.mode === "openai_compatible") {
    const userContent: Array<Record<string, unknown>> = [
      {
        type: "text",
        text: `${params.prompt}\n\nRespond ONLY with valid JSON matching the requested schema.`,
      },
    ];

    if (params.image) {
      userContent.push({
        type: "image_url",
        image_url: {
          url: `data:${params.image.mimeType};base64,${params.image.buffer.toString("base64")}`,
        },
      });
    }

    const { content, tokensUsed } = await callOpenAiCompatible({
      config,
      messages: [
        { role: "system", content: params.system },
        { role: "user", content: userContent },
      ],
      temperature: 0.2,
      jsonMode: true,
      timeoutMs: 25000,
    });

    return {
      data: params.schema.parse(extractJsonBlock(content)),
      modelUsed: config.model,
      tokensUsed,
    };
  }

  // Direct Google Gemini REST v1beta API
  const parts: Array<Record<string, unknown>> = [
    {
      text: `${params.system}\n\n${params.prompt}\n\nRespond ONLY with valid JSON matching the requested schema.`,
    },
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
    throw formatProviderError("Gemini API error", res.status, errText);
  }

  const json = (await res.json()) as {
    candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
    usageMetadata?: { totalTokenCount?: number };
  };

  const rawText = json.candidates?.[0]?.content?.parts?.[0]?.text;
  if (!rawText) {
    throw new Error("Gemini returned an empty response.");
  }

  return {
    data: params.schema.parse(extractJsonBlock(rawText)),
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

  if (config.mode === "openai_compatible") {
    const { content, tokensUsed } = await callOpenAiCompatible({
      config,
      messages: [
        { role: "system", content: params.system },
        ...params.messages,
      ],
      temperature: 0.35,
      jsonMode: false,
      timeoutMs: 20000,
    });

    return {
      text: content,
      modelUsed: config.model,
      tokensUsed,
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
    throw formatProviderError("Gemini API error", res.status, errText);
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
