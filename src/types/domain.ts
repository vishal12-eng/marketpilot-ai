export type UserRole = "user" | "admin";
export type ExperienceLevel = "Beginner" | "Intermediate" | "Advanced";
export type PlanTier = "free" | "pro" | "premium";
export type MarketPlatform = "polymarket" | "kalshi" | "uploaded";
export type Recommendation = "YES" | "NO" | "PASS";

export interface AuthUser {
  id: string;
  email: string;
  emailVerified: boolean;
  role: UserRole;
  isSuspended: boolean;
  fullName: string;
  username: string | null;
  country: string;
  experienceLevel: ExperienceLevel;
  preferredPlatforms: string[];
  interests: string[];
  researchPreferences: Record<string, unknown>;
  onboardingCompleted: boolean;
  avatarUrl: string | null;
  plan: PlanTier;
  subscriptionStatus: string;
  createdAt: string;
}

export interface DemoCarouselCard {
  id: string;
  title: string;
  category: string;
  yesPrice: number;
  noPrice: number;
  impliedProbability: number;
  trendPoints: number[];
  status: "Open" | "Closing Soon";
  aiSignal: "AI Signal Ready" | "High Uncertainty";
  platformLabel: string;
  isDemonstration: true;
}

export interface LiveMarket {
  id: string;
  platform: MarketPlatform;
  externalId: string;
  slug: string;
  title: string;
  question: string;
  description: string;
  category: string;
  status: "open" | "closed" | "resolved" | "unknown";
  resolutionCriteria: string;
  sourceUrl: string | null;
  expirationDate: string | null;
  isLiveSynced: boolean;
  fetchedAt: string | null;
  yesPrice: number | null;
  noPrice: number | null;
  impliedProbability: number | null;
  volumeUsd: number | null;
  liquidityUsd: number | null;
}

export interface MarketHistoryPoint {
  recordedAt: string;
  yesPrice: number;
  noPrice: number;
  impliedProbability: number;
  volumeUsd: number | null;
}

export interface VisionExtractionResult {
  marketTitle: string | null;
  marketQuestion: string | null;
  yesPrice: number | null;
  noPrice: number | null;
  expirationDate: string | null;
  platform: string | null;
  category: string | null;
  visibleDetails: string[];
  unclearFields: string[];
  needsClarification: boolean;
}

export interface AnalysisSource {
  id?: string;
  title: string;
  url: string;
  publisher: string;
  publishedAt: string | null;
  credibilityTier: "high" | "standard" | "unverified";
  snippet: string;
}

export interface AnalysisEvidence {
  id?: string;
  stance: "supporting" | "contradicting" | "neutral";
  claim: string;
  sourceTitle: string;
  sourceUrl: string;
  freshness: string;
  weight: number;
}

export interface PipelineStageResult {
  stage: number;
  name: string;
  status: "completed" | "partial" | "skipped" | "failed";
  summary: string;
}

export interface MarketAnalysisReport {
  id: string;
  userId: string;
  marketId: string | null;
  inputMode: "screenshot" | "url" | "search" | "provider";
  screenshotPath: string | null;
  marketTitle: string;
  marketQuestion: string;
  platform: string;
  category: string;
  yesPrice: number | null;
  noPrice: number | null;
  marketImpliedProbability: number | null;
  aiEstimatedProbability: number | null;
  recommendation: Recommendation;
  confidenceScore: number;
  executiveSummary: string;
  resolutionNotes: string;
  riskFactors: string[];
  missingInformation: string[];
  pipelineStages: PipelineStageResult[];
  sources: AnalysisSource[];
  evidence: AnalysisEvidence[];
  modelUsed: string;
  isStarred: boolean;
  createdAt: string;
}

export interface PaperPortfolioSummary {
  id: string;
  userId: string;
  startingBalance: number;
  cashBalance: number;
  realizedPnl: number;
  unrealizedPnl: number;
  totalEquity: number;
  isSimulated: true;
}

export interface PaperPosition {
  id: string;
  portfolioId: string;
  marketId: string | null;
  marketTitle: string;
  platform: string;
  side: "YES" | "NO";
  shares: number;
  entryPrice: number;
  currentPrice: number;
  costBasis: number;
  currentValue: number;
  unrealizedPnl: number;
  realizedPnl: number;
  status: "open" | "closed";
  openedAt: string;
  closedAt: string | null;
}

export interface PaperTransaction {
  id: string;
  marketTitle: string;
  action: "BUY" | "SELL" | "RESET";
  side: "YES" | "NO" | null;
  shares: number;
  price: number;
  amountUsd: number;
  realizedPnl: number;
  createdAt: string;
}

export interface CoachMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  analysisId: string | null;
  topic: string;
  modelUsed: string | null;
  createdAt: string;
}

export interface ProviderHealthStatus {
  provider: "polymarket" | "kalshi" | "gemini" | "news" | "stripe" | "database";
  label: string;
  status: "connected" | "disconnected" | "error" | "local";
  details: string;
  checkedAt: string;
}
