// 라이브러리 필터 조건. 주소 뒤 조건(?type=space&collect=link_only)으로 주고받는다. (PLAN 7번)
// - 같은 묶음 안에서 여러 개를 고르면 "또는"(OR), 묶음끼리는 "그리고"(AND). (PRD 검색 규칙과 같은 방식)
// - 목록에 없는 값은 버린다. 주소를 직접 고쳐도 이상한 조건이 데이터베이스에 가지 않게 한다.
// 태그 축·Credits·키워드는 PLAN 11번에서 더한다.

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

export function parseFilters(raw: RawParams): LibraryFilters {
  const sort = pick(raw, "sort", SORT_VALUES)[0] as LibraryFilters["sort"] | undefined;
  return {
    type: pick(raw, "type", TYPE_VALUES),
    collect: pick(raw, "collect", COLLECT_VALUES),
    analysis: pick(raw, "analysis", ANALYSIS_VALUES),
    review: pick(raw, "review", REVIEW_VALUES),
    sort: sort ?? "newest",
  };
}

export function hasActiveFilters(f: LibraryFilters) {
  return f.type.length + f.collect.length + f.analysis.length + f.review.length > 0;
}

/** 필터를 주소 뒤 조건 문자열로. 기본값(최신순)과 빈 묶음은 적지 않는다. */
export function toQuery(f: LibraryFilters): string {
  const p = new URLSearchParams();
  for (const { key } of FILTER_GROUPS) if (f[key].length) p.set(key, f[key].join(","));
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
