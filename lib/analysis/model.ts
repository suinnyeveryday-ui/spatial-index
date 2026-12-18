// 분석 모델과 요금표. (D-048: 모델은 고정하지 않고, 저비용 비전 모델부터 시험해 정한다)
// 바꾸려면 서버 환경 변수 ANALYSIS_MODEL에 모델 ID를 넣는다. 요금표에 없는 모델은 가장 비싼 요금으로 어림한다.

export const DEFAULT_MODEL = "claude-haiku-5-5";

export function analysisModel(): string {
  return process.env.ANALYSIS_MODEL?.trim() || DEFAULT_MODEL;
}

/** 100만 토큰당 달러 (입력, 출력). 2026-11 기준 Anthropic 공개 요금 */
const PRICES: Record<string, { input: number; output: number }> = {
  "claude-haiku-5-5": { input: 0.1, output: 0.5 },
  "claude-sonnet-5-5": { input: 2, output: 10 },
  "claude-opus-5-5": { input: 4, output: 20 },
};
const FALLBACK = { input: 10, output: 50 };

export type Usage = {
  input_tokens: number;
  output_tokens: number;
  cache_creation_input_tokens?: number | null;
  cache_read_input_tokens?: number | null;
};

/** 사용량으로 비용을 어림한다. 캐시 쓰기는 입력 요금의 1.25배, 캐시 읽기는 0.1배로 계산한다 */
export function estimateCost(model: string, u: Usage): number {
  const p = PRICES[model] ?? FALLBACK;
  const input = u.input_tokens + (u.cache_creation_input_tokens ?? 0) * 1.25 + (u.cache_read_input_tokens ?? 0) * 0.1;
  return (input * p.input + u.output_tokens * p.output) / 1_000_000;
}
