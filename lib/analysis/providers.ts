import "server-only";
import Anthropic from "@anthropic-ai/sdk";
import { zodOutputFormat } from "@anthropic-ai/sdk/helpers/zod";
import OpenAI from "openai";
import { zodResponseFormat } from "openai/helpers/zod";
import { estimateCost, type Provider } from "./model";
import { AnalysisSchema, type AnalysisOutput } from "./schema";

// AI 제공사별 요청. 같은 지시문·같은 응답 모양(AnalysisSchema)을 쓰고, 결과는 똑같이 validate.ts로 다시 검사한다.
// 지금은 OpenAI 키로 운영하고(D-147), Claude 키가 생기면 Claude로 돌아간다.

export type ModelInput = {
  system: string;
  text: string;
  image: { data: string; media: "image/jpeg" | "image/png" | "image/gif" | "image/webp" } | null;
};

export type ModelUsage = { input: number; output: number; cost: number };

export type ModelResult =
  | { kind: "ok"; parsed: AnalysisOutput; usage: ModelUsage }
  | { kind: "error"; reason: string; retryable: boolean; usage?: ModelUsage };

let anthropicClient: Anthropic | null = null;
let openaiClient: OpenAI | null = null;

async function callAnthropic(model: string, input: ModelInput): Promise<ModelResult> {
  const client = (anthropicClient ??= new Anthropic());
  const content: Anthropic.ContentBlockParam[] = [];
  if (input.image) content.push({ type: "image", source: { type: "base64", media_type: input.image.media, data: input.image.data } });
  content.push({ type: "text", text: input.text });
  try {
    const r = await client.messages.parse({
      model,
      max_tokens: 8000,
      system: [{ type: "text", text: input.system, cache_control: { type: "ephemeral" } }],
      messages: [{ role: "user", content }],
      output_config: { format: zodOutputFormat(AnalysisSchema) },
    });
    const cachedRead = r.usage.cache_read_input_tokens ?? 0;
    const cacheWrite = r.usage.cache_creation_input_tokens ?? 0;
    const total = r.usage.input_tokens + cachedRead + cacheWrite;
    const usage = { input: total, output: r.usage.output_tokens, cost: estimateCost(model, { input: total, cachedRead, cacheWrite, output: r.usage.output_tokens }) };
    if (r.stop_reason === "refusal") return { kind: "error", reason: "AI가 이 자료의 분석을 거절했습니다.", retryable: false, usage };
    if (r.stop_reason === "max_tokens" || !r.parsed_output) return { kind: "error", reason: "AI 응답이 형식에 맞지 않았습니다.", retryable: true, usage };
    return { kind: "ok", parsed: r.parsed_output, usage };
  } catch (e) {
    if (e instanceof Anthropic.AuthenticationError) return { kind: "error", reason: "API 키가 올바르지 않습니다.", retryable: false };
    if (e instanceof Anthropic.BadRequestError) return { kind: "error", reason: "AI가 요청을 받지 않았습니다 (400).", retryable: false };
    if (e instanceof Anthropic.RateLimitError) return { kind: "error", reason: "AI 요청이 많아 잠시 막혔습니다.", retryable: true };
    if (e instanceof Anthropic.APIError) return { kind: "error", reason: `AI 요청 실패 (${e.status ?? "연결 오류"})`, retryable: true };
    return { kind: "error", reason: "AI 요청 실패", retryable: true };
  }
}

async function callOpenAI(model: string, input: ModelInput): Promise<ModelResult> {
  const client = (openaiClient ??= new OpenAI());
  const content: OpenAI.Chat.ChatCompletionContentPart[] = [];
  if (input.image) content.push({ type: "image_url", image_url: { url: `data:${input.image.media};base64,${input.image.data}`, detail: "high" } });
  content.push({ type: "text", text: input.text });
  try {
    // 시스템 지시문을 맨 앞에 고정해 두면 OpenAI가 자동으로 캐시한다
    const r = await client.chat.completions.parse({
      model,
      max_completion_tokens: 8000,
      reasoning_effort: "low",
      messages: [
        { role: "system", content: input.system },
        { role: "user", content },
      ],
      response_format: zodResponseFormat(AnalysisSchema, "reference_analysis"),
    });
    const u = r.usage;
    const total = u?.prompt_tokens ?? 0;
    const cachedRead = u?.prompt_tokens_details?.cached_tokens ?? 0;
    const output = u?.completion_tokens ?? 0;
    const usage = { input: total, output, cost: estimateCost(model, { input: total, cachedRead, cacheWrite: 0, output }) };
    const choice = r.choices[0];
    if (choice?.message.refusal) return { kind: "error", reason: "AI가 이 자료의 분석을 거절했습니다.", retryable: false, usage };
    if (!choice || choice.finish_reason === "length" || !choice.message.parsed) return { kind: "error", reason: "AI 응답이 형식에 맞지 않았습니다.", retryable: true, usage };
    return { kind: "ok", parsed: choice.message.parsed, usage };
  } catch (e) {
    if (e instanceof OpenAI.AuthenticationError) return { kind: "error", reason: "API 키가 올바르지 않습니다.", retryable: false };
    if (e instanceof OpenAI.BadRequestError) return { kind: "error", reason: "AI가 요청을 받지 않았습니다 (400).", retryable: false };
    if (e instanceof OpenAI.RateLimitError) return { kind: "error", reason: "AI 요청이 많거나 크레딧이 부족합니다.", retryable: true };
    if (e instanceof OpenAI.APIError) return { kind: "error", reason: `AI 요청 실패 (${e.status ?? "연결 오류"})`, retryable: true };
    return { kind: "error", reason: "AI 응답을 읽지 못했습니다.", retryable: true };
  }
}

export function callModel(provider: Provider, model: string, input: ModelInput): Promise<ModelResult> {
  return provider === "openai" ? callOpenAI(model, input) : callAnthropic(model, input);
}
