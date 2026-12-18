import { TAXONOMY } from "@/lib/taxonomy";
import { CREDIT_KINDS, REF_TYPES, SENSORY_IDS, type AnalysisOutput } from "./schema";

// AI 응답을 믿지 않고 코드에서 다시 검사한다. (TAXONOMY.md 7장 10번, D-052)
// 규칙을 어긴 태그는 버리고 이유를 violations에 남긴다. 심각하면 Needs Review로 보낸다.

export const LIMITS = { standard: 15, experiential: 2, descriptive: 5, secondaryTypes: 2 } as const;

type RefType = (typeof REF_TYPES)[number];
type Evidence = "visual" | "interpretive" | "metadata";

export type ValidTag = { tagId: string; role: "primary" | "secondary"; evidence: Evidence; quote: string | null };
export type ValidCredit = { name: string; kind: (typeof CREDIT_KINDS)[number]; aliases: string[]; quote: string };
export type ValidDescriptive = { phrase: string; translation: string | null };
export type ValidSensory = { dimension: string; state: "scored" | "unknown" | "na"; score: number | null };

export type ValidatedAnalysis = {
  primaryType: RefType | null;
  secondaryTypes: RefType[];
  tags: ValidTag[];
  descriptive: ValidDescriptive[];
  credits: ValidCredit[];
  sensory: ValidSensory[];
  violations: string[];
  needsReview: string | null;
  status: "indexed" | "metadata_only" | "needs_review";
};

export type ValidateContext = {
  hasImage: boolean;
  /** 출처 글(제목, 설명, 사이트 이름, 작성자, 주소). Metadata 근거와 Credits가 실제로 출처에 있는지 확인한다 */
  sourceText: string;
};

const tagById = new Map(TAXONOMY.tags.map((t) => [t.id, t]));
const axisById = new Map(TAXONOMY.axes.map((a) => [a.id, a]));
const attrById = new Map(TAXONOMY.attributes.map((a) => [a.id, a]));
const applicability = new Map(TAXONOMY.applicability.map((a) => [`${a.attributeId}|${a.refType}`, a.level]));
// 표준 태그 이름·한국어 표시명·검색어와 같은 문구는 Descriptive Tag로 만들지 않는다 (TAXONOMY.md 2.3)
const tagNames = new Set(TAXONOMY.tags.flatMap((t) => [t.name, t.labelKo ?? "", ...t.synonymsKo].map((s) => s.toLowerCase()).filter(Boolean)));

const norm = (s: string) => s.normalize("NFKC").toLowerCase().replace(/\s+/g, " ").trim();
const isRefType = (s: string): s is RefType => (REF_TYPES as readonly string[]).includes(s);

/** 태그가 이 유형 조합에서 분석 대상인가 (TAXONOMY.md 4장) */
export function applies(attributeId: string, primary: RefType, secondary: RefType[]): boolean {
  const attr = attrById.get(attributeId);
  if (!attr) return false;
  if (attr.scope !== "common") return attr.refType === primary || secondary.includes(attr.refType as RefType);
  const level = applicability.get(`${attributeId}|${primary}`);
  if (level === "always" || level === "if_visible") return true;
  // 보조 유형에서 ●인 속성은 뚜렷할 때 함께 분석할 수 있다
  return secondary.some((t) => applicability.get(`${attributeId}|${t}`) === "always");
}

/** 15개 안에서 고르는 우선순위 (TAXONOMY.md 7장 5번). 숫자가 작을수록 먼저 */
function priority(tagId: string, evidence: Evidence): number {
  const axis = axisById.get(tagById.get(tagId)!.axisId)!;
  const attr = attrById.get(axis.attributeId)!;
  if (attr.id === "contextual.style") return 5;
  if (attr.layerId === "experiential") return 4;
  if (evidence === "metadata") return 3;
  if (evidence === "visual") return attr.scope === "common" ? 1 : 2;
  return 4;
}

export function validateAnalysis(raw: AnalysisOutput, ctx: ValidateContext): ValidatedAnalysis {
  const violations: string[] = [];
  const reviewReasons: string[] = [];
  const source = norm(ctx.sourceText);
  const inSource = (q: string | null | undefined) => !!q && norm(q).length >= 2 && source.includes(norm(q));

  // 1) 유형: Primary 1개, Secondary 최대 2개
  const primaryType = isRefType(raw.primary_type) ? raw.primary_type : null;
  if (!primaryType) reviewReasons.push("유형을 정하지 못했습니다.");
  const secondaryTypes = [...new Set(raw.secondary_types.filter(isRefType))].filter((t) => t !== primaryType);
  if (secondaryTypes.length > LIMITS.secondaryTypes) violations.push(`보조 유형이 ${secondaryTypes.length}개라 앞의 2개만 남김`);
  secondaryTypes.splice(LIMITS.secondaryTypes);
  if (raw.type_uncertain) reviewReasons.push(`분류가 불확실합니다${raw.uncertain_reason ? `: ${raw.uncertain_reason.slice(0, 200)}` : "."}`);

  // 2) 태그 하나씩: 목록, 중복, 근거, 유형별 범위
  let tags: ValidTag[] = [];
  const seen = new Set<string>();
  for (const t of raw.tags) {
    const def = tagById.get(t.tag_id);
    if (!def) {
      violations.push(`목록 밖 태그: ${t.tag_id.slice(0, 80)}`);
      continue;
    }
    if (seen.has(def.id)) {
      violations.push(`중복 태그: ${def.id}`);
      continue;
    }
    seen.add(def.id);

    let evidence = t.evidence as Evidence;
    if (!def.evidence.includes(evidence)) {
      const fallback = def.evidence.find((e) => e !== "metadata") as Evidence | undefined;
      if (!fallback) {
        violations.push(`근거가 맞지 않음(출처 확인 태그): ${def.id}`);
        continue;
      }
      violations.push(`근거를 ${evidence}에서 ${fallback}로 고침: ${def.id}`);
      evidence = fallback;
    }
    if (!ctx.hasImage && evidence !== "metadata") {
      violations.push(`이미지 없는 자료에 관찰·해석 태그: ${def.id}`);
      continue;
    }
    if (evidence === "metadata" && !inSource(t.evidence_quote)) {
      violations.push(`출처에 없는 근거로 붙인 태그: ${def.id}`);
      continue;
    }
    const axis = axisById.get(def.axisId)!;
    if (primaryType && !applies(axis.attributeId, primaryType, secondaryTypes)) {
      violations.push(`이 유형에서 분석하지 않는 속성: ${def.id}`);
      continue;
    }
    tags.push({ tagId: def.id, role: t.role, evidence, quote: evidence === "metadata" ? t.evidence_quote : null });
  }

  // 3) 상위 태그와 그 하위 태그가 함께 있으면 더 구체적인 하위 태그만 남긴다
  const ids = new Set(tags.map((t) => t.tagId));
  tags = tags.filter((t) => {
    const hasChild = TAXONOMY.tags.some((c) => c.parentId === t.tagId && ids.has(c.id));
    if (hasChild) violations.push(`하위 태그가 있어 상위 태그 뺌: ${t.tagId}`);
    return !hasChild;
  });

  // 4) 축별 단일·복수 규칙 (단일 축: 대표 1개 + 혼합 태그 없는 축만 보조 1개)
  const byAxis = new Map<string, ValidTag[]>();
  for (const t of tags) {
    const axisId = tagById.get(t.tagId)!.axisId;
    byAxis.set(axisId, [...(byAxis.get(axisId) ?? []), t]);
  }
  const keep = new Set<ValidTag>();
  for (const [axisId, list] of byAxis) {
    const axis = axisById.get(axisId)!;
    if (axis.selection === "single") {
      const ordered = [...list].sort((a, b) => (a.role === b.role ? 0 : a.role === "primary" ? -1 : 1));
      ordered[0].role = "primary";
      keep.add(ordered[0]);
      if (ordered[1]) {
        if (axis.hasMixTag) violations.push(`혼합 태그가 있는 단일 축에 보조 태그: ${ordered[1].tagId}`);
        else {
          ordered[1].role = "secondary";
          keep.add(ordered[1]);
        }
      }
      for (const extra of ordered.slice(2)) violations.push(`단일 축에 태그가 너무 많음: ${extra.tagId}`);
    } else {
      list.forEach((t, i) => {
        t.role = "primary";
        if (axis.maxCount && i >= axis.maxCount) violations.push(`복수 축 최대 ${axis.maxCount}개 초과: ${t.tagId}`);
        else keep.add(t);
      });
    }
  }
  tags = tags.filter((t) => keep.has(t));

  // 5) Experiential 최대 2개
  let experiential = 0;
  tags = tags.filter((t) => {
    const attr = attrById.get(axisById.get(tagById.get(t.tagId)!.axisId)!.attributeId)!;
    if (attr.layerId !== "experiential") return true;
    experiential++;
    if (experiential > LIMITS.experiential) violations.push(`Experiential 태그 2개 초과: ${t.tagId}`);
    return experiential <= LIMITS.experiential;
  });

  // 6) Standard Tags 최대 15개, 우선순위대로
  if (tags.length > LIMITS.standard) {
    const ranked = tags.map((t, i) => ({ t, i, p: priority(t.tagId, t.evidence) })).sort((a, b) => a.p - b.p || a.i - b.i);
    const kept = new Set(ranked.slice(0, LIMITS.standard).map((r) => r.t));
    violations.push(`Standard Tags ${tags.length}개라 우선순위대로 15개만 남김`);
    tags = tags.filter((t) => kept.has(t));
  }

  // 7) Descriptive Tags 최대 5개 (이미지 없는 자료는 만들지 않음)
  const descriptive: ValidDescriptive[] = [];
  if (ctx.hasImage) {
    const dseen = new Set<string>();
    for (const d of raw.descriptive_tags) {
      const phrase = d.en.replace(/\s+/g, " ").trim();
      const key = norm(phrase);
      if (!phrase || phrase.length > 60 || dseen.has(key) || tagNames.has(key)) continue;
      // 번역: 한글이 있고 60자 이하일 때만 쓴다
      const ko = d.ko.normalize("NFKC").replace(/\s+/g, " ").trim();
      const translation = ko && ko.length <= 60 && /[가-힣]/.test(ko) && norm(ko) !== key ? ko : null;
      dseen.add(key);
      descriptive.push({ phrase, translation });
    }
    if (descriptive.length > LIMITS.descriptive) violations.push(`Descriptive Tags ${descriptive.length}개라 5개만 남김`);
    descriptive.splice(LIMITS.descriptive);
  } else if (raw.descriptive_tags.length) {
    violations.push("이미지 없는 자료에 Descriptive Tags");
  }

  // 8) Credits: 출처에 이름이 실제로 있어야 한다 (추측 금지)
  const credits: ValidCredit[] = [];
  const cseen = new Set<string>();
  for (const c of raw.credits) {
    const name = c.name.replace(/\s+/g, " ").trim();
    if (!name || !inSource(name)) {
      violations.push(`출처에 없는 이름: ${name.slice(0, 60)}`);
      continue;
    }
    if (cseen.has(norm(name))) continue;
    cseen.add(norm(name));
    const aliases = [...new Set(c.aliases.map((a) => a.trim()).filter((a) => a && norm(a) !== norm(name)))].slice(0, 5);
    credits.push({ name: name.slice(0, 120), kind: c.kind, aliases, quote: c.evidence_quote.slice(0, 300) });
  }

  // 9) 감각 프로필: 이미지 없으면 모두 Unknown
  const given = new Map(raw.sensory.map((s) => [s.dimension, s]));
  const sensory: ValidSensory[] = SENSORY_IDS.map((dimension) => {
    const s = given.get(dimension);
    if (!ctx.hasImage || !s) return { dimension, state: "unknown", score: null };
    if (s.state === "scored") {
      if (s.score !== null && Number.isInteger(s.score) && s.score >= 1 && s.score <= 5) return { dimension, state: "scored", score: s.score };
      violations.push(`감각 점수가 1~5가 아님: ${dimension}`);
      return { dimension, state: "unknown", score: null };
    }
    return { dimension, state: s.state, score: null };
  });

  if (ctx.hasImage && primaryType && tags.length === 0) reviewReasons.push("규칙에 맞는 태그가 하나도 없습니다.");
  if (violations.length >= 6) reviewReasons.push(`AI 응답이 규칙을 ${violations.length}번 어겼습니다.`);

  const needsReview = reviewReasons.length ? reviewReasons.join(" ") : null;
  return {
    primaryType,
    secondaryTypes,
    tags,
    descriptive,
    credits,
    sensory,
    violations,
    needsReview,
    status: needsReview ? "needs_review" : ctx.hasImage ? "indexed" : "metadata_only",
  };
}
