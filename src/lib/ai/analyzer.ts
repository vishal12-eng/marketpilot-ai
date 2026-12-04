import { z } from "zod";
import {
  AiUnconfiguredError,
  generateChatTextWithGemini,
  generateStructuredWithGemini,
} from "@/lib/ai/gemini-client";
import { searchNewsEvidence } from "@/lib/ai/news-research";
import { recordUsage, saveMarketAnalysisReport } from "@/lib/db/analysis-repo";
import { createNotification, logAuditEvent } from "@/lib/db/auth-repo";
import { listStoredMarkets, recordIntegrationStatus } from "@/lib/db/markets-repo";
import type {
  LiveMarket,
  MarketAnalysisReport,
  PipelineStageResult,
  VisionExtractionResult,
} from "@/types/domain";

const visionSchema = z.object({
  marketTitle: z.string().nullable(),
  marketQuestion: z.string().nullable(),
  yesPrice: z.number().min(0).max(1).nullable(),
  noPrice: z.number().min(0).max(1).nullable(),
  expirationDate: z.string().nullable(),
  platform: z.string().nullable(),
  category: z.string().nullable(),
  visibleDetails: z.array(z.string()),
  unclearFields: z.array(z.string()),
  needsClarification: z.boolean(),
});

const analysisOutputSchema = z.object({
  aiEstimatedProbability: z.number().min(0).max(100).nullable(),
  recommendation: z.enum(["YES", "NO", "PASS"]),
  confidenceScore: z.number().int().min(0).max(100),
  executiveSummary: z.string().min(20),
  resolutionNotes: z.string(),
  evidence: z.array(
    z.object({
      stance: z.enum(["supporting", "contradicting", "neutral"]),
      claim: z.string(),
      sourceTitle: z.string(),
      sourceUrl: z.string(),
      freshness: z.string(),
      weight: z.number().int().min(0).max(100),
    })
  ),
  riskFactors: z.array(z.string()),
  missingInformation: z.array(z.string()),
});

export async function extractMarketFromScreenshot(params: {
  userId: string;
  buffer: Buffer;
  mimeType: string;
}): Promise<{ extraction: VisionExtractionResult; modelUsed: string }> {
  const started = Date.now();
  try {
    const result = await generateStructuredWithGemini({
      schema: visionSchema,
      system:
        "You are MarketPilot AI Vision Extractor. Extract prediction market details strictly from what is visibly shown in the uploaded screenshot. Never guess, infer, or hallucinate missing numbers, prices, or dates. Return null for any field not clearly visible, list unreadable or missing fields in unclearFields, and set needsClarification=true if title, question, or prices are missing.",
      prompt:
        "Extract marketTitle, marketQuestion, yesPrice (as decimal 0-1, e.g. 62c -> 0.62), noPrice (as decimal 0-1), expirationDate, platform (Polymarket, Kalshi, or other visible name), category, visibleDetails, unclearFields, and needsClarification.",
      image: { buffer: params.buffer, mimeType: params.mimeType },
    });

    await recordIntegrationStatus({ provider: "gemini", status: "connected" });
    await recordUsage({
      userId: params.userId,
      actionType: "vision_extract",
      modelUsed: result.modelUsed,
      tokensUsed: result.tokensUsed,
      latencyMs: Date.now() - started,
      status: "success",
    });

    return { extraction: result.data, modelUsed: result.modelUsed };
  } catch (err) {
    const status = err instanceof AiUnconfiguredError ? "unconfigured" : "error";
    await recordIntegrationStatus({
      provider: "gemini",
      status: err instanceof AiUnconfiguredError ? "disconnected" : "error",
      lastError: err instanceof Error ? err.message : "Vision extraction failed",
    });
    await recordUsage({
      userId: params.userId,
      actionType: "vision_extract",
      latencyMs: Date.now() - started,
      status,
    });
    throw err;
  }
}

export async function runMarketAnalysisPipeline(params: {
  userId: string;
  inputMode: "screenshot" | "url" | "search" | "provider";
  marketId?: string | null;
  marketTitle: string;
  marketQuestion: string;
  platform: string;
  category: string;
  yesPrice?: number | null;
  noPrice?: number | null;
  expirationDate?: string | null;
  resolutionCriteria?: string;
  screenshotPath?: string | null;
  clarificationNotes?: string;
}): Promise<MarketAnalysisReport> {
  const started = Date.now();
  const stages: PipelineStageResult[] = [];

  // Stage 1: Input Extraction
  stages.push({
    stage: 1,
    name: "Input Extraction",
    status: "completed",
    summary: `Prepared "${params.marketTitle}" via ${params.inputMode} input.`,
  });

  // Stage 2: Market Data Lookup (only real synced records)
  let matchedMarket: LiveMarket | null = null;
  const stored = await listStoredMarkets({
    search: params.marketTitle.slice(0, 40),
    limit: 5,
  });
  if (params.marketId) {
    matchedMarket = stored.find((m) => m.id === params.marketId) ?? stored[0] ?? null;
  } else if (stored.length > 0) {
    matchedMarket = stored[0];
  }

  const effectiveYes = params.yesPrice ?? matchedMarket?.yesPrice ?? null;
  const effectiveNo = params.noPrice ?? matchedMarket?.noPrice ?? null;
  const marketImpliedProb =
    effectiveYes !== null ? Math.round(effectiveYes * 1000) / 10 : null;

  stages.push({
    stage: 2,
    name: "Market Data",
    status: matchedMarket || effectiveYes !== null ? "completed" : "partial",
    summary: matchedMarket
      ? `Matched ${matchedMarket.platform} record (implied ${marketImpliedProb ?? "N/A"}%).`
      : effectiveYes !== null
        ? `Using user/screenshot pricing (YES ${(effectiveYes * 100).toFixed(1)}%).`
        : "No live synced price matched; proceeding with qualitative evidence.",
  });

  // Stage 3: Live News Research
  const newsRes = await searchNewsEvidence(params.marketQuestion || params.marketTitle, 7);
  stages.push({
    stage: 3,
    name: "News Research",
    status: newsRes.connected
      ? newsRes.sources.length > 0
        ? "completed"
        : "partial"
      : "failed",
    summary: newsRes.connected
      ? `Retrieved ${newsRes.sources.length} recent news source(s).`
      : `News search unavailable: ${newsRes.error || "disconnected"}.`,
  });

  // Stage 4-7: Gemini Evidence, Probability, Risk & Recommendation
  try {
    const promptContext = {
      marketTitle: params.marketTitle,
      marketQuestion: params.marketQuestion,
      platform: params.platform,
      category: params.category,
      actualMarketPrices: {
        yesPrice: effectiveYes,
        noPrice: effectiveNo,
        marketImpliedProbabilityPercent: marketImpliedProb,
      },
      expirationDate: params.expirationDate || matchedMarket?.expirationDate || null,
      resolutionCriteria:
        params.resolutionCriteria || matchedMarket?.resolutionCriteria || "Not specified",
      clarificationNotes: params.clarificationNotes || "",
      retrievedNewsSources: newsRes.sources.map((s) => ({
        title: s.title,
        publisher: s.publisher,
        publishedAt: s.publishedAt,
        credibilityTier: s.credibilityTier,
        url: s.url,
        snippet: s.snippet,
      })),
    };

    const aiResult = await generateStructuredWithGemini({
      schema: analysisOutputSchema,
      system: `You are MarketPilot AI Research Analyst. Produce an objective, evidence-based prediction market intelligence report.
STRICT RULES:
1. Clearly distinguish market-implied probability from your AI-estimated probability.
2. NEVER promise profit or guaranteed outcomes. Confidence (0-100) is certainty in analytical evidence quality, NOT probability of payout.
3. Recommend PASS whenever retrieved evidence is thin (<2 credible sources), contradictory, resolution criteria are ambiguous, or confidenceScore < 55.
4. Set aiEstimatedProbability to null if evidence is insufficient to form a responsible estimate.
5. Only cite URLs and claims grounded in the provided retrievedNewsSources or explicitly mark gaps in missingInformation.`,
      prompt: `Analyze this prediction market and return the structured 7-stage assessment:\n${JSON.stringify(promptContext, null, 2)}`,
    });

    const output = aiResult.data;
    // Enforce conservative guardrail: PASS when insufficient evidence or low confidence
    const insufficientEvidence = newsRes.sources.length < 2 || output.confidenceScore < 55;
    const finalRecommendation = insufficientEvidence ? "PASS" : output.recommendation;

    stages.push(
      {
        stage: 4,
        name: "Evidence Analysis",
        status: "completed",
        summary: `Evaluated ${output.evidence.length} structured evidence point(s).`,
      },
      {
        stage: 5,
        name: "Probability Assessment",
        status: output.aiEstimatedProbability !== null ? "completed" : "partial",
        summary:
          output.aiEstimatedProbability !== null
            ? `AI estimate: ${output.aiEstimatedProbability}% vs Market-implied: ${marketImpliedProb ?? "N/A"}%.`
            : "Evidence insufficient for numeric probability estimate.",
      },
      {
        stage: 6,
        name: "Risk Assessment",
        status: "completed",
        summary: `Identified ${output.riskFactors.length} risk factor(s) and ${output.missingInformation.length} data gap(s).`,
      },
      {
        stage: 7,
        name: "Final Report",
        status: "completed",
        summary: `Issued ${finalRecommendation} with ${output.confidenceScore}/100 analytical confidence.`,
      }
    );

    const savedReport = await saveMarketAnalysisReport({
      userId: params.userId,
      marketId: matchedMarket?.id ?? params.marketId ?? null,
      inputMode: params.inputMode,
      screenshotPath: params.screenshotPath ?? null,
      marketTitle: params.marketTitle,
      marketQuestion: params.marketQuestion,
      platform: params.platform,
      category: params.category,
      yesPrice: effectiveYes,
      noPrice: effectiveNo,
      marketImpliedProbability: marketImpliedProb,
      aiEstimatedProbability: output.aiEstimatedProbability,
      recommendation: finalRecommendation,
      confidenceScore: output.confidenceScore,
      executiveSummary: output.executiveSummary,
      resolutionNotes: output.resolutionNotes,
      riskFactors: output.riskFactors,
      missingInformation: output.missingInformation,
      pipelineStages: stages,
      sources: newsRes.sources,
      evidence: output.evidence,
      modelUsed: aiResult.modelUsed,
      extractedPayload: promptContext,
    });

    await recordIntegrationStatus({ provider: "gemini", status: "connected" });
    await recordUsage({
      userId: params.userId,
      actionType: "market_analysis",
      modelUsed: aiResult.modelUsed,
      tokensUsed: aiResult.tokensUsed,
      latencyMs: Date.now() - started,
      status: "success",
      metadata: { recommendation: finalRecommendation, analysisId: savedReport.id },
    });
    await createNotification({
      userId: params.userId,
      title: `Analysis Ready: ${finalRecommendation}`,
      body: `${params.marketTitle} (${output.confidenceScore}/100 confidence)`,
      category: "analysis",
    });
    await logAuditEvent({
      userId: params.userId,
      action: "analysis.created",
      resourceType: "market_analyses",
      resourceId: savedReport.id,
      details: { recommendation: finalRecommendation, inputMode: params.inputMode },
    });

    return savedReport;
  } catch (err) {
    const status = err instanceof AiUnconfiguredError ? "unconfigured" : "error";
    await recordIntegrationStatus({
      provider: "gemini",
      status: err instanceof AiUnconfiguredError ? "disconnected" : "error",
      lastError: err instanceof Error ? err.message : "Analysis failed",
    });
    await recordUsage({
      userId: params.userId,
      actionType: "market_analysis",
      latencyMs: Date.now() - started,
      status,
    });
    throw err;
  }
}

export async function askAiCoach(params: {
  userId: string;
  message: string;
  history: Array<{ role: "user" | "assistant"; content: string }>;
  analysisContext?: MarketAnalysisReport | null;
}): Promise<{ reply: string; modelUsed: string }> {
  const started = Date.now();

  const contextSnippet = params.analysisContext
    ? `\nReferenced Market Analysis:\n- Title: ${params.analysisContext.marketTitle}\n- Recommendation: ${params.analysisContext.recommendation} (Confidence ${params.analysisContext.confidenceScore}/100)\n- Market-implied probability: ${params.analysisContext.marketImpliedProbability ?? "N/A"}%\n- AI-estimated probability: ${params.analysisContext.aiEstimatedProbability ?? "N/A"}%\n- Summary: ${params.analysisContext.executiveSummary}\n- Risks: ${params.analysisContext.riskFactors.join("; ")}`
    : "";

  try {
    const res = await generateChatTextWithGemini({
      system: `You are MarketPilot AI Coach, an objective prediction market educator.
Explain concepts clearly: prediction markets, implied probabilities, YES/NO pricing, resolution rules, liquidity, calibration, risk, and common cognitive mistakes.
Never promise profits or tell users to wager real money. Always distinguish market-implied probability from analytical estimates.${contextSnippet}`,
      messages: [
        ...params.history.slice(-10),
        { role: "user", content: params.message },
      ],
    });

    await recordUsage({
      userId: params.userId,
      actionType: "coach_message",
      modelUsed: res.modelUsed,
      tokensUsed: res.tokensUsed,
      latencyMs: Date.now() - started,
      status: "success",
    });

    return { reply: res.text, modelUsed: res.modelUsed };
  } catch (err) {
    const status = err instanceof AiUnconfiguredError ? "unconfigured" : "error";
    await recordUsage({
      userId: params.userId,
      actionType: "coach_message",
      latencyMs: Date.now() - started,
      status,
    });
    throw err;
  }
}
