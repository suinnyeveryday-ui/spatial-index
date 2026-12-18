// 분석 제공사·모델·요금표. (D-048: 모델은 고정하지 않고, 저비용 비전 모델부터 시험해 정한다)
// 제공사: ANALYSIS_PROVIDER(anthropic | openai)로 정한다. 없으면 ANTHROPIC_API_KEY가 있으면 Claude, 없고 OPENAI_API_KEY가 있으면 OpenAI. (D-147)
// 모델: ANALYSIS_MODEL로 바꿀 수 있다. 요금표에 없는 모델은 비싼 요금으로 어림한다(한도를 넉넉히 지키는 쪽).

export type Provider = "anthropic" | "openai";

export const DEFAULT_MODELS: Record<Provider, string> = {
  anthropic: "claude-haiku-5-5",
  openai: "gpt-5.4-mini",
};

export function analysisProvider(): Provider | null {
  const forced = process.env.ANALYSIS_PROVIDER?.trim().toLowerCase();
  if (forced === "anthropic") return process.env.ANTHROPIC_API_KEY ? "anthropic" : null;
  if (forced === "openai") return process.env.OPENAI_API_KEY ? "openai" : null;
  if (process.env.ANTHROPIC_API_KEY) return "anthropic";
  if (process.env.OPENAI_API_KEY) return "openai";
  return null;
}

export function analysisModel(provider: Provider): string {
  return process.env.ANALYSIS_MODEL?.trim() || DEFAULT_MODELS[provider];
}

/** 100만 토큰당 달러. cached = 캐시에서 다시 읽은 입력 (2026-12 기준 각 사 공개 요금) */
const PRICES: Record<string, { input: number; cached: number; output: number }> = {
  "claude-haiku-5-5": { input: 0.1, cached: 0.01, output: 0.5 },
  "claude-sonnet-5-5": { input: 2, cached: 0.1, output: 10 },
  "claude-opus-5-5": { input: 4, cached: 0.2, output: 20 },
  "gpt-5.4-nano": { input: 0.2, cached: 0.02, output: 1.25 },
  "gpt-5.4-mini": { input: 0.75, cached: 0.075, output: 4.5 },
};
const FALLBACK = { input: 10, cached: 10, output: 50 };

/** 사용량(입력은 캐시 포함 전체)으로 비용을 어림한다. 캐시 쓰기 할증(Claude 1.25배)은 cacheWrite 토큰에 붙인다 */
export function estimateCost(model: string, u: { input: number; cachedRead: number; cacheWrite: number; output: number }): number {
  const p = PRICES[model] ?? FALLBACK;
  const fresh = u.input - u.cachedRead - u.cacheWrite;
  return (fresh * p.input + u.cacheWrite * p.input * 1.25 + u.cachedRead * p.cached + u.output * p.output) / 1_000_000;
}
