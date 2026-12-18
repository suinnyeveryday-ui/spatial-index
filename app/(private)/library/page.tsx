import { Suspense } from "react";
import type { Metadata } from "next";
import { connection } from "next/server";
import { IndexCard } from "@/app/components/index-card";
import { INDEX_CARDS, pad } from "@/app/components/index-cards";
import { ReferenceCard } from "@/app/components/reference-card";
import { requireSession } from "@/lib/auth/session";
import Link from "next/link";
import { FILTER_GROUPS, parseFilters, toggleHref, toQuery } from "@/lib/references/filters";
import { countByFilter, listReferences } from "@/lib/references/store";
import { FilterPanel, GROUP_TITLES, valueLabel } from "./filter-panel";
import { AddReference } from "./add-reference";

export const metadata: Metadata = { title: "Library · Spatial Index" };

type SearchParams = PageProps<"/library">["searchParams"];

// 라이브러리: 상단에 + Add Reference, 왼쪽 필터, 오른쪽 카드 격자. (PLAN 7번)
// 필터는 주소 뒤 조건으로 주고받아, 새로고침하거나 주소를 저장해도 같은 화면이 나온다.
export default function LibraryPage({ searchParams }: PageProps<"/library">) {
  return (
    <main className="grid flex-1 grid-cols-1 md:grid-cols-[230px_1fr]">
      <aside className="hidden border-line px-7 py-8 md:block md:border-r">
        <div className="sticky top-8">
          <Suspense fallback={<p className="caption">Filter</p>}>
            <FilterAside searchParams={searchParams} />
          </Suspense>
        </div>
      </aside>

      <section className="min-w-0 px-6 py-8 sm:px-10">
        <AddReference>
          <div>
            <p className="note text-foreground">Library</p>
            <h1 className="mt-2 font-serif text-5xl font-light">The Index</h1>
          </div>
        </AddReference>

        <Suspense fallback={<GridSkeleton />}>
          <ReferenceGrid searchParams={searchParams} />
        </Suspense>
      </section>
    </main>
  );
}

async function FilterAside({ searchParams }: { searchParams: SearchParams }) {
  await requireSession();
  const filters = parseFilters(await searchParams);
  await connection();
  const counts = await countByFilter();
  return <FilterPanel filters={filters} counts={counts} />;
}

async function ReferenceGrid({ searchParams }: { searchParams: SearchParams }) {
  await requireSession();
  const filters = parseFilters(await searchParams);
  await connection();
  const [items, counts] = await Promise.all([listReferences(filters), countByFilter()]);

  if (counts.total === 0) return <EmptyLibrary />;

  const active = FILTER_GROUPS.flatMap(({ key }) => filters[key].map((value) => ({ key, value })));
  const sortHref = (sort: "newest" | "oldest") => `/library${toQuery({ ...filters, sort })}`;

  return (
    <>
      {/* 좁은 화면에서는 필터를 접어 둔다 */}
      <details className="mt-6 border border-line bg-paper px-4 py-3 md:hidden">
        <summary className="caption cursor-pointer text-foreground">
          Filter{active.length > 0 ? ` · ${active.length}` : ""}
        </summary>
        <div className="mt-4">
          <FilterPanel filters={filters} counts={counts} />
        </div>
      </details>

      <div className="mt-6 flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
        <p className="font-mono text-[11px] tabular-nums">
          {String(items.length).padStart(3, "0")}
          <span className="text-muted">
            {active.length > 0 ? ` / ${String(counts.total).padStart(3, "0")}` : ""} references
          </span>
        </p>
        <div className="flex items-center gap-4 text-[12px]" aria-label="정렬">
          {(["newest", "oldest"] as const).map((sort) => (
            <Link
              key={sort}
              href={sortHref(sort)}
              scroll={false}
              aria-current={filters.sort === sort ? "true" : undefined}
              className={`font-serif text-base italic ${filters.sort === sort ? "text-foreground underline underline-offset-4" : "text-muted hover:text-foreground"}`}
            >
              {sort === "newest" ? "Newest" : "Oldest"}
            </Link>
          ))}
        </div>
      </div>

      {active.length > 0 && (
        <ul className="mt-3 flex flex-wrap gap-2" aria-label="적용된 필터">
          {active.map(({ key, value }) => (
            <li key={key + value}>
              <Link
                href={toggleHref(filters, key, value)}
                scroll={false}
                className="flex items-center gap-2 border border-foreground px-2.5 py-1 font-mono text-[10px] uppercase tracking-wider hover:bg-foreground hover:text-white"
                aria-label={`${GROUP_TITLES[key].ko} ${valueLabel(key, value)} 필터 빼기`}
              >
                <span className="text-muted">{GROUP_TITLES[key].en}</span> {valueLabel(key, value)} <span aria-hidden>×</span>
              </Link>
            </li>
          ))}
        </ul>
      )}

      {items.length === 0 ? (
        <div className="mt-10 border border-dashed border-line px-8 py-14 text-center">
          <p className="font-serif text-2xl font-light">조건에 맞는 레퍼런스가 없습니다.</p>
          <p className="note mt-2">필터를 하나씩 빼 보거나</p>
          <Link href="/library" scroll={false} className="mt-4 inline-block bg-foreground px-5 py-2 font-serif italic text-white">
            Show all
          </Link>
        </div>
      ) : (
        <div className="mt-5 grid grid-cols-2 gap-4 sm:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-5">
          {items.map((item) => (
            <ReferenceCard key={item.id} item={item} />
          ))}
        </div>
      )}
    </>
  );
}

function GridSkeleton() {
  return (
    <div className="mt-11 grid grid-cols-2 gap-4 sm:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-5" aria-label="불러오는 중">
      {Array.from({ length: 8 }, (_, i) => (
        <div key={i} className="aspect-[3/4] animate-pulse bg-surface" />
      ))}
    </div>
  );
}

// 저장한 레퍼런스가 없을 때만 견본 카드를 보여 준다. 실제 데이터와 섞이지 않도록 탭에 "Sample"을 적는다.
function EmptyLibrary() {
  return (
    <div className="mt-8 grid gap-8 lg:grid-cols-[1fr_1.4fr]">
      <div className="flex flex-col justify-between bg-foreground p-8 text-white">
        <div>
          <p className="caption text-white/50">No. 000 · Empty</p>
          <p className="mt-5 font-serif text-3xl leading-tight">아직 저장된 레퍼런스가 없습니다.</p>
          <p className="mt-4 text-[13px] leading-relaxed text-white/65">
            오른쪽 위 + Add Reference를 누르거나, 이 화면 아무 곳에나 URL을 붙여넣으면 바로 저장됩니다. 저장한 공간은 번호가 붙은 색인 카드로 쌓입니다.
          </p>
        </div>
        <p className="mt-12 font-serif text-7xl font-light leading-none">000</p>
      </div>
      <div>
        <div aria-label="견본 카드 (실제 데이터 아님)" className="grid grid-cols-3 gap-3">
          {INDEX_CARDS.slice(0, 6).map((card) => (
            <IndexCard key={card.no} card={card} tab={`Sample ${pad(card.no)}`} sizes="(min-width: 1024px) 16vw, 33vw" className="aspect-[3/4]" />
          ))}
        </div>
        <p className="note mt-3 text-right">Sample cards · 실제 라이브러리 데이터가 아닙니다</p>
      </div>
    </div>
  );
}
