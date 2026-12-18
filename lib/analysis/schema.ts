import { z } from "zod";
import { TAXONOMY } from "@/lib/taxonomy";

// AI에게 요구하는 응답 모양. 제공사의 구조화된 응답 기능(Claude output_config.format, OpenAI response_format)으로 이 모양을 강제한다.
// 모양이 맞아도 내용(개수, 축 규칙, 목록 밖 태그 등)은 validate.ts에서 다시 검사한다. (D-052)

export const REF_TYPES = ["space", "material", "graphic", "object", "archive", "concept"] as const;
export const EVIDENCE = ["visual", "interpretive", "metadata"] as const;
export const CREDIT_KINDS = ["architect", "designer", "brand", "photographer", "place", "other"] as const;
export const SENSORY_IDS = TAXONOMY.sensoryDimensions.map((d) => d.id) as [string, ...string[]];

export const AnalysisSchema = z.object({
  primary_type: z.enum(REF_TYPES),
  secondary_types: z.array(z.enum(REF_TYPES)),
  type_uncertain: z.boolean(),
  uncertain_reason: z.string().nullable(),
  tags: z.array(
    z.object({
      tag_id: z.string(),
      role: z.enum(["primary", "secondary"]),
      evidence: z.enum(EVIDENCE),
      evidence_quote: z.string().nullable(),
    }),
  ),
  // 한 문구에 영어 원문과 한국어 번역을 함께 받는다. 번역을 별도 태그로 만들지 않는다 (TAXONOMY.md 2.4)
  descriptive_tags: z.array(z.object({ en: z.string(), ko: z.string() })),
  credits: z.array(
    z.object({
      name: z.string(),
      kind: z.enum(CREDIT_KINDS),
      aliases: z.array(z.string()),
      evidence_quote: z.string(),
    }),
  ),
  sensory: z.array(
    z.object({
      dimension: z.enum(SENSORY_IDS),
      state: z.enum(["scored", "unknown", "na"]),
      score: z.number().int().nullable(),
    }),
  ),
});

export type AnalysisOutput = z.infer<typeof AnalysisSchema>;
