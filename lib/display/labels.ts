// 한·영 표시 (PLAN 11번, TAXONOMY.md 2.4장)
// 기준은 영어 이름과 ID이고, 한국어는 표시명이다. 표시 방식은 설정에서 고른다(기본 한·영 병기).
import { TAXONOMY } from "@/lib/taxonomy";

export const TAG_DISPLAY_VALUES = ["both", "en", "ko"] as const;
export type TagDisplay = (typeof TAG_DISPLAY_VALUES)[number];
export const DEFAULT_TAG_DISPLAY: TagDisplay = "both";
export const TAG_DISPLAY_LABELS: Record<TagDisplay, { title: string; note: string }> = {
  both: { title: "한·영 병기", note: "영어 표준 이름 위에, 한국어를 작고 옅게 함께" },
  en: { title: "English", note: "영어 표준 이름만" },
  ko: { title: "한국어", note: "한국어 표시명만 (없으면 영어)" },
};

export const asTagDisplay = (v: unknown): TagDisplay =>
  TAG_DISPLAY_VALUES.includes(v as TagDisplay) ? (v as TagDisplay) : DEFAULT_TAG_DISPLAY;

/** 화면에 보일 글: main은 크게, sub는 작게(병기일 때만). 한국어가 없거나 같으면 sub는 없다 */
export type Label = { main: string; sub: string | null; mainLang: "en" | "ko" };

export function pickLabel(en: string | null | undefined, ko: string | null | undefined, mode: TagDisplay): Label {
  const e = en?.trim() || null;
  const k = ko?.trim() || null;
  if (mode === "ko") return k ? { main: k, sub: null, mainLang: "ko" } : { main: e ?? "", sub: null, mainLang: "en" };
  if (mode === "en" || !k || k === e) return e ? { main: e, sub: null, mainLang: "en" } : { main: k ?? "", sub: null, mainLang: "ko" };
  return e ? { main: e, sub: k, mainLang: "en" } : { main: k, sub: null, mainLang: "ko" };
}

const tagById = new Map(TAXONOMY.tags.map((t) => [t.id, t]));
const axisById = new Map(TAXONOMY.axes.map((a) => [a.id, a]));
const attrById = new Map(TAXONOMY.attributes.map((a) => [a.id, a]));
const layerById = new Map(TAXONOMY.layers.map((l) => [l.id, l]));

export function tagLabel(tagId: string, mode: TagDisplay): Label {
  const t = tagById.get(tagId);
  return t ? pickLabel(t.name, t.labelKo, mode) : { main: tagId, sub: null, mainLang: "en" };
}
export const axisLabel = (id: string, mode: TagDisplay) => pickLabel(axisById.get(id)?.name ?? id, axisById.get(id)?.labelKo, mode);
export const attributeLabel = (id: string, mode: TagDisplay) => pickLabel(attrById.get(id)?.name ?? id, attrById.get(id)?.labelKo, mode);
export const layerLabel = (id: string, mode: TagDisplay) => pickLabel(layerById.get(id)?.name ?? id, layerById.get(id)?.labelKo, mode);

/** 한 줄 글로 (title 속성, aria-label 등) */
export const plain = (l: Label) => (l.sub ? `${l.main} ${l.sub}` : l.main);

/** Descriptive Tag의 영어·한국어 글. 원문 언어(lang)와 번역(translation)으로 고른다 */
export function descriptiveLabel(d: { phrase: string; lang: "en" | "ko"; translation: string | null }, mode: TagDisplay): Label {
  const en = d.lang === "en" ? d.phrase : d.translation;
  const ko = d.lang === "ko" ? d.phrase : d.translation;
  // 번역이 없으면 원문을 그대로 보여 준다
  if (mode === "en" && !en) return { main: d.phrase, sub: null, mainLang: d.lang };
  return pickLabel(en, ko, mode);
}

/** 글에 한글이 있으면 한국어로 본다 */
export const isKorean = (s: string) => /[가-힣]/.test(s);
