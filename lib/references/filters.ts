// 라이브러리 필터 조건. 주소 뒤 조건(?type=space&collect=link_only)으로 주고받는다. (PLAN 7번)
// - 같은 묶음 안에서 여러 개를 고르면 "또는"(OR), 묶음끼리는 "그리고"(AND). (PRD 검색 규칙과 같은 방식)
// - 목록에 없는 값은 버린다. 주소를 직접 고쳐도 이상한 조건이 데이터베이스에 가지 않게 한다.
// - tag: Standard Tag ID(상세 화면에서 태그를 누르면 들어온다). 같은 축 안은 OR, 축끼리는 AND, 상위 태그는 하위 태그를 포함한다
// - desc: Descriptive Tag 문구(정확히 같은 문구)
// - credit: Credits 대상 번호. 여러 개는 OR, 태그 조건과는 AND (TAXONOMY.md 9장 7번)
// - q: 키워드. 한국어·영어·혼용 모두 같은 태그 ID로 바꿔 찾는다 (lib/search/keywords.ts)
import { MAX_QUERY } from "@/lib/search/keywords";
import { TAXONOMY } from "@/lib/taxonomy";

const TAG_IDS = new Set(TAXONOMY.tags.map((t) => t.id));

export const TYPE_VALUES = ["space", "material", "graphic", "object", "archive", "concept", "none"] as const;
export const COLLECT_VALUES = ["complete", "partial", "link_only"] as const;
export const ANALYSIS_VALUES = ["pending", "indexed", "metadata_only", "not_analyzed", "needs_review"] as const;
export const REVIEW_VALUES = ["unreviewed", "reviewed"] as const;
export const SORT_VALUES = ["newest", "oldest"] as const;

export type LibraryFilters = {
  type: string[];
  collect: string[];
  analysis: string[];
  review: string[];
  tag: string[];
  desc: string[];
  credit: number[];
  q: string;
  sort: (typeof SORT_VALUES)[number];
};

export type FilterGroup = "type" | "collect" | "analysis" | "review";

export const FILTER_GROUPS: { key: FilterGroup; values: readonly string[] }[] = [
  { key: "type", values: TYPE_VALUES },
  { key: "collect", values: COLLECT_VALUES },
  { key: "analysis", values: ANALYSIS_VALUES },
  { key: "review", values: REVIEW_VALUES },
];

type RawParams = Record<string, string | string[] | undefined>;

function pick(raw: RawParams, key: string, allowed: readonly string[]): string[] {
  const v = raw[key];
  const list = (Array.isArray(v) ? v : v ? [v] : []).flatMap((s) => s.split(","));
  return [...new Set(list.map((s) => s.trim().toLowerCase()).filter((s) => allowed.includes(s)))];
}

/** 정해진 목록이 없는 값(태그 ID, 문구). 여러 개는 같은 이름을 반복해 받는다(?tag=a&tag=b) */
function pickFree(raw: RawParams, key: string, max: number): string[] {
  const v = raw[key];
  const list = Array.isArray(v) ? v : v ? [v] : [];
  return [...new Set(list.map((s) => s.normalize("NFKC").replace(/\s+/g, " ").trim()).filter(Boolean))].slice(0, max);
}

export function parseFilters(raw: RawParams): LibraryFilters {
  const sort = pick(raw, "sort", SORT_VALUES)[0] as LibraryFilters["sort"] | undefined;
  return {
    type: pick(raw, "type", TYPE_VALUES),
    collect: pick(raw, "collect", COLLECT_VALUES),
    analysis: pick(raw, "analysis", ANALYSIS_VALUES),
    review: pick(raw, "review", REVIEW_VALUES),
    tag: pickFree(raw, "tag", 10).filter((t) => TAG_IDS.has(t)),
    desc: pickFree(raw, "desc", 5).map((d) => d.toLowerCase()).filter((d) => d.length <= 60),
    credit: pickFree(raw, "credit", 10).map(Number).filter((n) => Number.isInteger(n) && n > 0),
    q: (Array.isArray(raw.q) ? raw.q[0] : raw.q ?? "").normalize("NFKC").replace(/\s+/g, " ").trim().slice(0, MAX_QUERY),
    sort: sort ?? "newest",
  };
}

export function hasActiveFilters(f: LibraryFilters) {
  return f.type.length + f.collect.length + f.analysis.length + f.review.length + f.tag.length + f.desc.length + f.credit.length > 0 || f.q !== "";
}

/** 필터를 주소 뒤 조건 문자열로. 기본값(최신순)과 빈 묶음은 적지 않는다. */
export function toQuery(f: LibraryFilters): string {
  const p = new URLSearchParams();
  for (const { key } of FILTER_GROUPS) if (f[key].length) p.set(key, f[key].join(","));
  for (const t of f.tag) p.append("tag", t);
  for (const d of f.desc) p.append("desc", d);
  for (const c of f.credit) p.append("credit", String(c));
  if (f.q) p.set("q", f.q);
  if (f.sort !== "newest") p.set("sort", f.sort);
  const s = p.toString();
  return s ? `?${s}` : "";
}

/** 한 값을 켜거나 끈 주소 */
export function toggleHref(f: LibraryFilters, group: FilterGroup, value: string): string {
  const cur = f[group];
  const next = cur.includes(value) ? cur.filter((v) => v !== value) : [...cur, value];
  return `/library${toQuery({ ...f, [group]: next })}`;
}

/** 태그·문구 하나를 켜거나 끈 주소 */
export function toggleFreeHref(f: LibraryFilters, group: "tag" | "desc", value: string): string {
  const cur = f[group];
  const next = cur.includes(value) ? cur.filter((v) => v !== value) : [...cur, value];
  return `/library${toQuery({ ...f, [group]: next })}`;
}

/** Credits 대상 하나를 켜거나 끈 주소 */
export function toggleCreditHref(f: LibraryFilters, id: number): string {
  const next = f.credit.includes(id) ? f.credit.filter((v) => v !== id) : [...f.credit, id];
  return `/library${toQuery({ ...f, credit: next })}`;
}

/** 키워드를 뺀 주소 */
export const clearQueryHref = (f: LibraryFilters) => `/library${toQuery({ ...f, q: "" })}`;

/** 상세 화면에서 태그 하나로 검색하는 주소 */
export const tagSearchHref = (tagId: string) => `/library?tag=${encodeURIComponent(tagId)}`;
export const descSearchHref = (phrase: string) => `/library?desc=${encodeURIComponent(phrase.toLowerCase())}`;
