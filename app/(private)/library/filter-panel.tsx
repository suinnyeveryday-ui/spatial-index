import Link from "next/link";
import { Bi } from "@/app/components/bi";
import { pad } from "@/app/components/index-cards";
import { layerLabel, pickLabel, tagLabel, type TagDisplay } from "@/lib/display/labels";
import { ANALYSIS_LABELS, COLLECT_LABELS, REVIEW_LABELS } from "@/lib/references/labels";
import {
  FILTER_GROUPS,
  hasActiveFilters,
  toggleCreditHref,
  toggleFreeHref,
  toggleHref,
  type FilterGroup,
  type LibraryFilters,
} from "@/lib/references/filters";
import type { CreditFacet, FilterCounts } from "@/lib/references/store";
import { REFERENCE_TYPE_LABELS, TAXONOMY } from "@/lib/taxonomy";

// 왼쪽 필터 칸. 값을 누르면 주소 뒤 조건이 바뀌고 격자가 다시 그려진다. (PLAN 7번, 11번)
// 같은 묶음(같은 축) 안에서 여러 개를 고르면 "또는", 묶음(축)끼리는 "그리고". 상위 태그는 하위 태그를 포함한다.
// 태그는 라이브러리에 실제로 붙은 것만 보여 준다. 층위는 접어 두고, 고른 태그가 있는 층위만 펼친다.

const attrById = new Map(TAXONOMY.attributes.map((a) => [a.id, a]));

/** 축 이름: "속성 › 축". 속성과 축 이름이 같으면(Period › Period) 하나만 */
function axisPath(axisId: string, mode: TagDisplay) {
  const ax = TAXONOMY.axes.find((a) => a.id === axisId)!;
  const attr = attrById.get(ax.attributeId)!;
  const join = (a: string | null, b: string | null) => (a === b ? a : `${a} › ${b}`);
  return pickLabel(join(attr.name, ax.name), join(attr.labelKo, ax.labelKo), mode);
}

const CREDIT_KIND: Record<string, string> = { architect: "Architect", designer: "Designer", brand: "Brand", photographer: "Photo", place: "Place", other: "Credit" };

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

export function FilterPanel({ filters, counts, tagCounts, credits, display }: {
  filters: LibraryFilters;
  counts: FilterCounts;
  tagCounts: Record<string, number>;
  credits: CreditFacet[];
  display: TagDisplay;
}) {
  const shown = (id: string) => (tagCounts[id] ?? 0) > 0 || filters.tag.includes(id);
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

      {/* 태그: 층위 → 축 → 태그 */}
      <section className="mt-6 border-t border-foreground pt-3">
        <h2 className="flex items-baseline justify-between">
          <span className="font-serif text-lg">
            Tags <span className="note">표준 태그</span>
          </span>
          <span className="font-mono text-[10px] text-muted">{pad(FILTER_GROUPS.length + 1)}</span>
        </h2>
        <p className="note mt-1">같은 축은 또는, 축끼리는 그리고</p>
        {TAXONOMY.layers.map((layer) => {
          const axes = TAXONOMY.axes
            .filter((ax) => attrById.get(ax.attributeId)?.layerId === layer.id)
            .map((ax) => ({ ax, tags: TAXONOMY.tags.filter((t) => t.axisId === ax.id && shown(t.id)) }))
            .filter((x) => x.tags.length > 0);
          if (axes.length === 0) return null;
          const picked = axes.reduce((n, x) => n + x.tags.filter((t) => filters.tag.includes(t.id)).length, 0);
          return (
            <details key={layer.id} open={picked > 0} className="group/layer mt-3 border-b border-line pb-2">
              <summary className="flex cursor-pointer list-none items-baseline justify-between gap-2 py-1">
                <Bi label={layerLabel(layer.id, display)} className="caption text-foreground" subClassName="!text-[11px] !ml-1.5 normal-case tracking-normal" />
                <span className="font-mono text-[10px] text-muted">
                  {picked > 0 ? `${picked} · ` : ""}
                  <span aria-hidden className="inline-block transition-transform group-open/layer:rotate-90">›</span>
                </span>
              </summary>
              {axes.map(({ ax, tags }) => (
                <div key={ax.id} className="mt-2.5">
                  <Bi label={axisPath(ax.id, display)} stack className="block text-[11px] leading-snug text-muted" subClassName="!text-[10px] text-muted/80" />
                  <ul className="mt-1">
                    {tags.map((t) => {
                      const on = filters.tag.includes(t.id);
                      return (
                        <li key={t.id} className={t.parentId ? "pl-3" : ""}>
                          <Link
                            href={toggleFreeHref(filters, "tag", t.id)}
                            scroll={false}
                            aria-pressed={on}
                            className={`group flex items-start justify-between gap-2 py-1 text-[12.5px] leading-snug transition-colors ${on ? "text-foreground" : "text-muted hover:text-foreground"}`}
                          >
                            <span className="flex items-start gap-2.5">
                              <span aria-hidden className={`mt-[3px] size-2.5 shrink-0 border transition-colors ${on ? "border-foreground bg-foreground" : "border-line group-hover:border-foreground"}`} />
                              <Bi label={tagLabel(t.id, display)} subClassName="!text-[11px]" />
                            </span>
                            <span className="font-mono text-[10px] tabular-nums">{tagCounts[t.id] ?? 0}</span>
                          </Link>
                        </li>
                      );
                    })}
                  </ul>
                </div>
              ))}
            </details>
          );
        })}
        {Object.keys(tagCounts).length === 0 && <p className="note mt-2">분석이 끝난 레퍼런스가 생기면 태그가 여기에 나타납니다.</p>}
      </section>

      {/* Credits: 건축가·디자이너·브랜드. 태그 조건과는 그리고 */}
      <section className="mt-6 border-t border-foreground pt-3">
        <h2 className="flex items-baseline justify-between">
          <span className="font-serif text-lg">
            Credits <span className="note">건축가·디자이너·브랜드</span>
          </span>
          <span className="font-mono text-[10px] text-muted">{pad(FILTER_GROUPS.length + 2)}</span>
        </h2>
        {credits.length === 0 ? (
          <p className="note mt-2">출처에 적힌 이름이 있는 레퍼런스가 아직 없습니다.</p>
        ) : (
          <ul className="mt-2">
            {credits.map((c) => {
              const on = filters.credit.includes(c.id);
              return (
                <li key={c.id}>
                  <Link
                    href={toggleCreditHref(filters, c.id)}
                    scroll={false}
                    aria-pressed={on}
                    className={`group flex items-start justify-between gap-2 py-1 text-[12.5px] leading-snug transition-colors ${on ? "text-foreground" : "text-muted hover:text-foreground"}`}
                  >
                    <span className="flex items-start gap-2.5">
                      <span aria-hidden className={`mt-[3px] size-2.5 shrink-0 border transition-colors ${on ? "border-foreground bg-foreground" : "border-line group-hover:border-foreground"}`} />
                      <span>
                        {c.name}
                        <span className="caption ml-1.5 !text-[9px]">{CREDIT_KIND[c.kind] ?? c.kind}</span>
                      </span>
                    </span>
                    <span className="font-mono text-[10px] tabular-nums">{c.count}</span>
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </nav>
  );
}
