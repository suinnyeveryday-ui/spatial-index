import { applies } from "@/lib/analysis/validate";
import { TAXONOMY, type RefType } from "@/lib/taxonomy";

// 사용자가 상세 화면에서 태그를 붙일 때의 규칙 (PLAN 10번). AI 응답과 같은 규칙을 코드로 지킨다 (CLAUDE.md).
// - 목록 밖·사용 중단 태그는 안 된다. 이미 붙은 태그도 다시 붙이지 않는다
// - 단일 선택 축에서 다른 태그를 고르면 "바꾸기": 그 축의 기존 태그를 빼고 새 태그를 넣는다
// - 상위·하위 태그는 함께 두지 않는다: 새 태그와 부모·자식 관계인 태그를 뺀다
// - 복수 선택 축의 최대 개수, Experiential 2개, 전체 15개를 넘지 않는다
// - 유형별 적용 범위(TAXONOMY.md 4장)를 지킨다. 유형을 정하지 않은 자료는 범위를 묻지 않는다

const tagById = new Map(TAXONOMY.tags.map((t) => [t.id, t]));
const axisById = new Map(TAXONOMY.axes.map((a) => [a.id, a]));
const attrById = new Map(TAXONOMY.attributes.map((a) => [a.id, a]));

export const MAX_STANDARD = 15;
export const MAX_EXPERIENTIAL = 2;
export const MAX_DESCRIPTIVE = 5;

export type AddTagCheck = { ok: true; remove: string[] } | { ok: false; error: string };

const layerOf = (tagId: string) => {
  const t = tagById.get(tagId);
  const ax = t && axisById.get(t.axisId);
  return ax ? attrById.get(ax.attributeId)?.layerId : undefined;
};
const isAncestor = (a: string, b: string) => b.startsWith(a + ".") && tagById.get(b)?.axisId === tagById.get(a)?.axisId;

export function checkAddTag(current: string[], tagId: string, types: { primary: RefType | null; secondary: RefType[] }): AddTagCheck {
  const tag = tagById.get(tagId);
  if (!tag) return { ok: false, error: "분류 체계에 없는 태그입니다." };
  if (current.includes(tagId)) return { ok: false, error: "이미 붙어 있는 태그입니다." };
  const axis = axisById.get(tag.axisId)!;
  if (types.primary && !applies(axis.attributeId, types.primary, types.secondary)) {
    return { ok: false, error: `${attrById.get(axis.attributeId)?.name ?? "이"} 속성은 이 유형에는 쓰지 않습니다. 유형을 먼저 바꿔 주세요.` };
  }

  const remove = new Set<string>();
  for (const id of current) {
    if (isAncestor(id, tagId) || isAncestor(tagId, id)) remove.add(id);
    else if (axis.selection === "single" && tagById.get(id)?.axisId === axis.id) remove.add(id);
  }
  const after = current.filter((id) => !remove.has(id));

  if (axis.selection === "multi") {
    const inAxis = after.filter((id) => tagById.get(id)?.axisId === axis.id).length;
    if (inAxis >= axis.maxCount) return { ok: false, error: `${axis.name} 축은 최대 ${axis.maxCount}개입니다. 하나를 빼고 붙여 주세요.` };
  }
  if (layerOf(tagId) === "experiential" && after.filter((id) => layerOf(id) === "experiential").length >= MAX_EXPERIENTIAL) {
    return { ok: false, error: `Experiential 태그는 최대 ${MAX_EXPERIENTIAL}개입니다.` };
  }
  if (after.length >= MAX_STANDARD) return { ok: false, error: `Standard Tags는 최대 ${MAX_STANDARD}개입니다.` };
  return { ok: true, remove: [...remove] };
}

/** Descriptive Tag 정리: 공백 정리, 60자 이하, 표준 태그 이름(영어·한국어 표시명·검색어)과 같으면 안 된다 */
const standardNames = new Set(TAXONOMY.tags.flatMap((t) => [t.name, t.labelKo ?? "", ...t.synonymsKo].map((s) => s.toLowerCase()).filter(Boolean)));
export function cleanDescriptive(phrase: string): { ok: true; phrase: string; normalized: string } | { ok: false; error: string } {
  const p = phrase.normalize("NFKC").replace(/\s+/g, " ").trim();
  if (!p) return { ok: false, error: "내용을 적어 주세요." };
  if (p.length > 60) return { ok: false, error: "60자 이하로 적어 주세요." };
  const n = p.toLowerCase();
  if (standardNames.has(n)) return { ok: false, error: "같은 이름의 Standard Tag가 있습니다. Standard Tags에서 붙여 주세요." };
  return { ok: true, phrase: p, normalized: n };
}

/**
 * 재분석 결과를 사용자 수정과 합친다 (D-047). 사용자 태그는 그대로 두고, AI 태그는 다음일 때 버린다:
 * 사용자가 지운 태그, 사용자 태그와 같은 단일 축·상하위 관계, 축 최대 개수·Experiential 2·전체 15를 넘길 때.
 */
export function mergeAiTags<T extends { tagId: string }>(userTags: string[], aiTags: T[], excluded: string[]): T[] {
  const ex = new Set(excluded);
  const kept: T[] = [];
  const all = [...userTags];
  for (const t of aiTags) {
    const tag = tagById.get(t.tagId);
    if (!tag || ex.has(t.tagId) || all.includes(t.tagId)) continue;
    const axis = axisById.get(tag.axisId)!;
    if (userTags.some((u) => isAncestor(u, t.tagId) || isAncestor(t.tagId, u))) continue;
    if (axis.selection === "single" && userTags.some((u) => tagById.get(u)?.axisId === axis.id)) continue;
    if (axis.selection === "multi" && all.filter((id) => tagById.get(id)?.axisId === axis.id).length >= axis.maxCount) continue;
    if (layerOf(t.tagId) === "experiential" && all.filter((id) => layerOf(id) === "experiential").length >= MAX_EXPERIENTIAL) continue;
    if (all.length >= MAX_STANDARD) continue;
    kept.push(t);
    all.push(t.tagId);
  }
  return kept;
}

/** 재분석 Descriptive Tags 합치기: 사용자가 지운 것은 빼고, 사용자 것과 합쳐 5개까지 */
/** 단수·복수만 다른 문구를 같은 것으로 본다 (minimal furnishings = minimal furnishing) */
const looseKey = (s: string) => s.toLowerCase().split(/[\s-]+/).map((w) => w.replace(/(?<=\w{3})(es|s)$/, "")).join(" ");

/**
 * userKeys: 사용자 Descriptive Tag의 원문·번역(소문자). 원문이든 번역이든 겹치면 같은 태그로 본다.
 * userCount: 사용자 태그 개수 (5개 한도 계산)
 */
export function mergeAiDescriptive<T extends { phrase: string; translation: string | null }>(
  userKeys: string[], userCount: number, ai: T[], excluded: string[],
): T[] {
  const ex = new Set(excluded.map(looseKey));
  const seen = new Set(userKeys.map(looseKey));
  const out: T[] = [];
  for (const d of ai) {
    const keys = [d.phrase, d.translation].filter((s): s is string => !!s).map(looseKey);
    if (keys.some((k) => ex.has(k) || seen.has(k)) || userCount + out.length >= MAX_DESCRIPTIVE) continue;
    keys.forEach((k) => seen.add(k));
    out.push(d);
  }
  return out;
}
