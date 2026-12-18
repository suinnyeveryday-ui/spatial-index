import Link from "next/link";
import { pad } from "@/app/components/index-cards";
import { ANALYSIS_LABELS, COLLECT_LABELS, REVIEW_LABELS } from "@/lib/references/labels";
import { FILTER_GROUPS, hasActiveFilters, toggleHref, type FilterGroup, type LibraryFilters } from "@/lib/references/filters";
import type { FilterCounts } from "@/lib/references/store";
import { REFERENCE_TYPE_LABELS } from "@/lib/taxonomy";

// 왼쪽 필터 칸. 값을 누르면 주소 뒤 조건이 바뀌고 격자가 다시 그려진다. (PLAN 7번)
// 같은 묶음 안에서 여러 개를 고르면 "또는", 묶음끼리는 "그리고".

export const GROUP_TITLES: Record<FilterGroup, { en: string; ko: string }> = {
  type: { en: "Type", ko: "유형" },
  collect: { en: "Collection", ko: "수집 상태" },
  analysis: { en: "Analysis", ko: "분석 상태" },
  review: { en: "Review", ko: "검토 상태" },
};

export function valueLabel(group: FilterGroup, value: string): string {
  if (group === "type") return value === "none" ? "Unclassified" : REFERENCE_TYPE_LABELS[value as keyof typeof REFERENCE_TYPE_LABELS];
  if (group === "collect") return COLLECT_LABELS[value as keyof typeof COLLECT_LABELS];
  if (group === "analysis") return ANALYSIS_LABELS[value as keyof typeof ANALYSIS_LABELS];
  return REVIEW_LABELS[value as keyof typeof REVIEW_LABELS];
}

export function FilterPanel({ filters, counts }: { filters: LibraryFilters; counts: FilterCounts }) {
  return (
    <nav aria-label="필터">
      <div className="flex items-baseline justify-between">
        <p className="caption">Filter</p>
        {hasActiveFilters(filters) && (
          <Link href={filters.sort === "oldest" ? "/library?sort=oldest" : "/library"} scroll={false} className="note hover:text-foreground">
            모두 지우기
          </Link>
        )}
      </div>

      {FILTER_GROUPS.map(({ key, values }, gi) => {
        const title = GROUP_TITLES[key];
        return (
          <section key={key} className="mt-6 border-t border-foreground pt-3">
            <h2 className="flex items-baseline justify-between">
              <span className="font-serif text-lg">
                {title.en} <span className="note">{title.ko}</span>
              </span>
              <span className="font-mono text-[10px] text-muted">{pad(gi + 1)}</span>
            </h2>
            <ul className="mt-2">
              {values.map((value) => {
                const on = filters[key].includes(value);
                const n = counts[key][value] ?? 0;
                return (
                  <li key={value}>
                    <Link
                      href={toggleHref(filters, key, value)}
                      scroll={false}
                      aria-pressed={on}
                      className={`group flex items-center justify-between gap-2 py-1.5 text-[13px] transition-colors ${
                        on ? "text-foreground" : n === 0 ? "text-muted/50 hover:text-muted" : "text-muted hover:text-foreground"
                      }`}
                    >
                      <span className="flex items-center gap-2.5">
                        <span
                          aria-hidden
                          className={`size-2.5 border transition-colors ${on ? "border-foreground bg-foreground" : "border-line group-hover:border-foreground"}`}
                        />
                        {valueLabel(key, value)}
                      </span>
                      <span className="font-mono text-[10px] tabular-nums">{n}</span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          </section>
        );
      })}

      <p className="note mt-8">빛·재료·Credits 같은 태그 필터와 검색은 AI 분석(PLAN 8번) 뒤 검색 단계(PLAN 11번)에서 열립니다.</p>
    </nav>
  );
}
