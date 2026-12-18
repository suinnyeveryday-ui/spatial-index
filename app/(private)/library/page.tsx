import { Suspense } from "react";
import type { Metadata } from "next";
import { after, connection } from "next/server";
import { analysisEnabled, processQueue, queueStatus } from "@/lib/analysis/queue";
import { AnalysisWatcher } from "./analysis-watcher";
import { kstLabel } from "@/lib/analysis/limits";
import { IndexCard } from "@/app/components/index-card";
import { INDEX_CARDS, pad } from "@/app/components/index-cards";
import { ReferenceCard } from "@/app/components/reference-card";
import { refNo } from "@/lib/references/labels";
import { requireSession } from "@/lib/auth/session";
import Link from "next/link";
import { clearQueryHref, FILTER_GROUPS, parseFilters, toggleCreditHref, toggleFreeHref, toggleHref, toQuery, type LibraryFilters } from "@/lib/references/filters";
import { plain, tagLabel, type TagDisplay } from "@/lib/display/labels";
import { getTagDisplay } from "@/lib/display/settings";
import { parseKeywords } from "@/lib/search/keywords";
import { Bi } from "@/app/components/bi";
import { countByFilter, creditFacets, listReferences, tagFacets } from "@/lib/references/store";
import { FilterPanel, GROUP_TITLES, valueLabel } from "./filter-panel";
import { AddReference } from "./add-reference";

export const metadata: Metadata = { title: "Library · Spatial Index" };

// 화면을 보낸 뒤 after()로 AI 분석을 이어서 처리하므로, 서버 실행 시간을 넉넉히 둔다 (Vercel)
export const maxDuration = 120;

type SearchParams = PageProps<"/library">["searchParams"];

// 라이브러리: 상단에 + Add Reference, 왼쪽 필터, 오른쪽 카드 격자. (PLAN 7번)
// 필터는 주소 뒤 조건으로 주고받아, 새로고침하거나 주소를 저장해도 같은 화면이 나온다.
export default function LibraryPage({ searchParams }: PageProps<"/library">) {
  return (
    <main className="grid flex-1 grid-cols-1 md:grid-cols-[230px_1fr]">
      <aside className="hidden border-line px-7 py-8 md:block md:border-r">
        {/* 태그가 많아도 필터 칸만 따로 스크롤된다 */}
        <div className="sticky top-8 -mr-3 max-h-[calc(100vh-4rem)] overflow-y-auto pr-3 [scrollbar-width:thin]">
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
  const [counts, tagCounts, credits, display] = await Promise.all([countByFilter(), tagFacets(), creditFacets(), getTagDisplay()]);
  return <FilterPanel filters={filters} counts={counts} tagCounts={tagCounts} credits={credits} display={display} />;
}

async function ReferenceGrid({ searchParams }: { searchParams: SearchParams }) {
  await requireSession();
  const raw = await searchParams;
  const filters = parseFilters(raw);
  const deletedId = Number(Array.isArray(raw.deleted) ? raw.deleted[0] : raw.deleted);
  await connection();
  const [items, counts, queue, display, tagCounts, credits] = await Promise.all([
    listReferences(filters), countByFilter(), queueStatus(), getTagDisplay(), tagFacets(), creditFacets(),
  ]);

  if (counts.total === 0) return <EmptyLibrary />;

  // 앱을 열면 남은 Pending을 오래된 순서로 이어서 분석한다 (D-045, D-102)
  const aiOn = analysisEnabled();
  if (aiOn && queue.waiting > 0 && !queue.limit.blocked) after(() => processQueue());

  const statusChips = FILTER_GROUPS.flatMap(({ key }) => filters[key].map((value) => ({
    id: key + value,
    href: toggleHref(filters, key, value),
    group: GROUP_TITLES[key].en,
    label: valueLabel(key, value),
    aria: `${GROUP_TITLES[key].ko} ${valueLabel(key, value)} 필터 빼기`,
  })));
  // 태그·Descriptive·Credits·키워드 조건
  const creditName = new Map(credits.map((c) => [c.id, c.name]));
  const tagChips = [
    ...filters.tag.map((t) => ({ id: "tag" + t, href: toggleFreeHref(filters, "tag", t), group: "Tag", label: plain(tagLabel(t, display)), aria: `${plain(tagLabel(t, display))} 태그 조건 빼기` })),
    ...filters.desc.map((d) => ({ id: "desc" + d, href: toggleFreeHref(filters, "desc", d), group: "Descriptive", label: d, aria: `${d} 조건 빼기` })),
    ...filters.credit.map((c) => ({ id: "credit" + c, href: toggleCreditHref(filters, c), group: "Credit", label: creditName.get(c) ?? `#${c}`, aria: `${creditName.get(c) ?? c} 조건 빼기` })),
    ...(filters.q ? [{ id: "q", href: clearQueryHref(filters), group: "Search", label: filters.q, aria: `검색어 ${filters.q} 빼기` }] : []),
  ];
  const active = [...statusChips, ...tagChips];
  const sortHref = (sort: "newest" | "oldest") => `/library${toQuery({ ...filters, sort })}`;

  return (
    <>
      {/* 좁은 화면에서는 필터를 접어 둔다 */}
      <details className="mt-6 border border-line bg-paper px-4 py-3 md:hidden">
        <summary className="caption cursor-pointer text-foreground">
          Filter{active.length > 0 ? ` · ${active.length}` : ""}
        </summary>
        <div className="mt-4">
          <FilterPanel filters={filters} counts={counts} tagCounts={tagCounts} credits={credits} display={display} />
        </div>
      </details>

      {Number.isInteger(deletedId) && deletedId > 0 && (
        <p role="status" className="mt-6 border-l-2 border-foreground bg-paper px-4 py-2.5 text-[12px] text-muted">
          {refNo(deletedId)}을(를) 삭제했습니다. 태그·메모·추가 출처·분석 기록도 함께 지웠습니다.
        </p>
      )}
      <SearchBox filters={filters} display={display} />
      <AnalysisWatcher active={aiOn && queue.waiting > 0 && !queue.limit.blocked} />
      <AnalysisNotice aiOn={aiOn} waiting={queue.waiting} limit={queue.limit} />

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
          {active.map((c) => (
            <li key={c.id}>
              <Link
                href={c.href}
                scroll={false}
                className="flex items-center gap-2 border border-foreground px-2.5 py-1 font-mono text-[10px] uppercase tracking-wider hover:bg-foreground hover:text-white"
                aria-label={c.aria}
              >
                <span className="text-muted">{c.group}</span> {c.label} <span aria-hidden>×</span>
              </Link>
            </li>
          ))}
        </ul>
      )}

      {items.length === 0 ? (
        <div className="mt-10 border border-dashed border-line px-8 py-14 text-center">
          <p className="font-serif text-2xl font-light">조건에 맞는 레퍼런스가 없습니다.</p>
          <p className="note mt-2">{filters.q ? "다른 말(영어·한국어)로 찾아보거나, 필터를 하나씩 빼 보거나" : "필터를 하나씩 빼 보거나"}</p>
          <Link href="/library" scroll={false} className="mt-4 inline-block bg-foreground px-5 py-2 font-serif italic text-white">
            Show all
          </Link>
        </div>
      ) : (
        <div className="mt-5 grid grid-cols-2 gap-4 sm:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-5">
          {items.map((item) => (
            <ReferenceCard key={item.id} item={item} display={display} />
          ))}
        </div>
      )}
    </>
  );
}

// 키워드 검색창. 주소 뒤 조건(q)으로 보내 다른 필터와 함께 쓴다(그리고).
// 검색어가 어떤 표준 태그로 바뀌었는지 아래에 보여 줘서, 한국어로 찾아도 같은 태그로 찾는다는 것을 알 수 있게 한다.
function SearchBox({ filters, display }: { filters: LibraryFilters; display: TagDisplay }) {
  const keep = [...new URLSearchParams(toQuery({ ...filters, q: "" }).slice(1))];
  const terms = parseKeywords(filters.q);
  return (
    <div className="mt-6">
      <form action="/library" role="search" className="flex items-stretch border border-foreground bg-paper">
        {keep.map(([k, v], i) => (
          <input key={k + i} type="hidden" name={k} value={v} />
        ))}
        <label htmlFor="library-q" className="caption flex items-center border-r border-line px-3 text-foreground">Search</label>
        <input
          id="library-q"
          name="q"
          type="search"
          defaultValue={filters.q}
          maxLength={100}
          placeholder="오크 diffused, 따뜻한 간접광, Tadao Ando, 메모 속 낱말…"
          className="min-w-0 flex-1 bg-transparent px-3 py-2.5 text-[14px] placeholder:text-muted/70 focus:outline-none"
        />
        <button type="submit" className="bg-foreground px-4 font-serif text-[15px] italic text-white hover:opacity-80">Find</button>
      </form>
      {terms.length > 0 ? (
        <p className="mt-2 flex flex-wrap items-baseline gap-x-3 gap-y-1 text-[12px] text-muted" aria-label="검색어 해석">
          <span className="caption">검색어 해석</span>
          {terms.map((t) => (
            <span key={t.text}>
              <span className="text-foreground">{t.text}</span>
              {t.tagIds.length > 0 ? (
                <>
                  <span aria-hidden> → </span>
                  {t.tagIds.slice(0, 3).map((id, i) => (
                    <span key={id}>
                      {i > 0 && " / "}
                      <Bi label={tagLabel(id, display)} className="font-serif text-[13px] italic text-foreground" subClassName="!text-[11px]" />
                    </span>
                  ))}
                  {t.tagIds.length > 3 && ` 외 ${t.tagIds.length - 3}`}
                  <span className="ml-1 text-[11px]">· 태그 또는 글</span>
                </>
              ) : (
                <span className="ml-1 text-[11px]">· 글에서 찾기</span>
              )}
            </span>
          ))}
        </p>
      ) : (
        <p className="note mt-2">제목·태그(영어·한국어)·Descriptive·출처·Credits·메모·저장 이유에서 찾습니다. 낱말끼리는 모두 만족해야 합니다.</p>
      )}
    </div>
  );
}

// AI 분석 상황 한 줄. 키가 없거나 한도에 걸리면 이유를 보여 준다 (수집·저장은 계속된다)
function AnalysisNotice({ aiOn, waiting, limit }: { aiOn: boolean; waiting: number; limit: Awaited<ReturnType<typeof queueStatus>>["limit"] }) {
  if (aiOn && waiting === 0) return null;
  const text = !aiOn
    ? "AI 분석이 꺼져 있습니다. 서버 환경 변수 ANTHROPIC_API_KEY 또는 OPENAI_API_KEY가 필요합니다. 저장은 계속되고, 키를 넣으면 대기 중인 것부터 분석합니다."
    : limit.blocked
      ? `${limit.reason} 저장은 계속되고, 분석은 ${kstLabel(limit.resumesAt)}(한국 시간)에 한도가 풀리면 이어집니다. 한도는 Settings에서 바꿀 수 있습니다.`
      : `분석 중 · 대기 ${waiting}건. 화면을 닫아도 계속됩니다.`;
  return (
    <p className="mt-6 flex items-center gap-2.5 border-l-2 border-foreground bg-paper px-4 py-2.5 text-[12px] text-muted" role="status">
      {aiOn && !limit.blocked && <span aria-hidden className="size-1.5 animate-pulse rounded-full bg-foreground" />}
      {text}
    </p>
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
