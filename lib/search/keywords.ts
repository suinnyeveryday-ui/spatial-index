// 키워드 검색어 해석 (PLAN 11번, TAXONOMY.md 9장 4·9번)
// - 영어 이름, 한국어 표시명, 한국어 검색어 중 무엇으로 써도 같은 표준 태그 ID로 바꾼다.
// - 한국어와 영어가 섞여도(예: "오크 diffused") 말마다 따로 바꾼다. 여러 낱말로 된 이름("목재 느낌", "low key")은 긴 것부터 맞춘다.
// - 태그로 바뀌지 않는 말은 글(제목·출처·Credits·메모·Descriptive Tags·태그 이름)에서 찾는다.
// - 말과 말 사이는 AND. 태그로 바뀐 말은 "그 태그(하위 포함)가 붙었거나, 글에 그 말이 있으면" 맞는 것으로 본다.
import { TAXONOMY } from "@/lib/taxonomy";

export type KeywordTerm = {
  /** 사용자가 쓴 말 (정리한 형태) */
  text: string;
  /** 이 말과 연결된 표준 태그 ID. 없으면 글에서만 찾는다 */
  tagIds: string[];
};

export const MAX_TERMS = 8;
export const MAX_QUERY = 100;
const MAX_NGRAM = 4;

/** 비교용 정리: 호환 문자 통일, 소문자, 공백 하나로 */
export function normalizeQuery(s: string): string {
  return s.normalize("NFKC").toLowerCase().replace(/[“”"']/g, " ").replace(/\s+/g, " ").trim();
}

/** 사전 열쇠: 하이픈·슬래시·&·가운뎃점을 공백으로 바꿔 "low-key" = "low key", "counter/bar" = "counter bar" */
const keyOf = (s: string) => normalizeQuery(s).replace(/[-/&·,]+/g, " ").replace(/\s+/g, " ").trim();

function buildDictionary(): Map<string, Set<string>> {
  const dict = new Map<string, Set<string>>();
  const add = (term: string | null | undefined, id: string) => {
    if (!term) return;
    for (const k of [keyOf(term), keyOf(term).replace(/ /g, "")]) {
      if (!k) continue;
      if (!dict.has(k)) dict.set(k, new Set());
      dict.get(k)!.add(id);
    }
  };
  for (const t of TAXONOMY.tags) {
    add(t.name, t.id);
    add(t.labelKo, t.id);
    for (const s of t.synonymsKo) add(s, t.id);
  }
  return dict;
}

const DICT = buildDictionary();

/** 검색창의 글을 말 단위로 나누고, 표준 태그와 연결한다 */
export function parseKeywords(q: string): KeywordTerm[] {
  const tokens = normalizeQuery(q.slice(0, MAX_QUERY))
    .split(/[\s,+]+/)
    .map((t) => t.replace(/^[-/&·]+|[-/&·]+$/g, ""))
    .filter(Boolean);
  const terms: KeywordTerm[] = [];
  let i = 0;
  while (i < tokens.length && terms.length < MAX_TERMS) {
    let matched: KeywordTerm | null = null;
    // 긴 묶음부터: "목재 느낌", "low key" 같은 여러 낱말 이름을 먼저 맞춘다
    for (let n = Math.min(MAX_NGRAM, tokens.length - i); n >= 1; n--) {
      const words = tokens.slice(i, i + n);
      const ids = DICT.get(keyOf(words.join(" "))) ?? (n > 1 ? DICT.get(words.join("")) : undefined);
      if (ids) {
        matched = { text: words.join(" "), tagIds: [...ids].sort() };
        i += n;
        break;
      }
    }
    if (!matched) {
      matched = { text: tokens[i], tagIds: [] };
      i += 1;
    }
    if (!terms.some((t) => t.text === matched!.text)) terms.push(matched);
  }
  return terms;
}

/** SQL LIKE에 넣을 때 %, _, \ 를 글자로 취급하게 한다 */
export const likeEscape = (s: string) => s.replace(/[\\%_]/g, (c) => `\\${c}`);
