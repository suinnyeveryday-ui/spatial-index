import { Suspense } from "react";
import type { Metadata } from "next";
import { connection } from "next/server";
import { IndexCard } from "@/app/components/index-card";
import { INDEX_CARDS, pad } from "@/app/components/index-cards";
import { ReferenceCard } from "@/app/components/reference-card";
import { requireSession } from "@/lib/auth/session";
import { listReferences } from "@/lib/references/store";
import { AddReference } from "./add-reference";

export const metadata: Metadata = { title: "Library · Spatial Index" };

// 라이브러리: 상단에 + Add Reference, 왼쪽 필터 칸, 오른쪽 카드 격자.
// 필터는 PLAN 7번, 검색은 PLAN 11번에서 채운다.
export default function LibraryPage() {
  return (
    <main className="grid flex-1 grid-cols-1 md:grid-cols-[220px_1fr]">
      <aside className="hidden border-line px-8 py-8 md:block md:border-r" aria-label="필터">
        <p className="caption">Filter</p>
        <ul className="mt-5">
          {["Type", "Light", "Material", "Credits", "Status"].map((name, i) => (
            <li key={name} className="flex items-baseline justify-between border-b border-line py-3 text-muted">
              <span className="font-serif text-lg">{name}</span>
              <span className="font-mono text-[10px]">{pad(i + 1)}</span>
            </li>
          ))}
        </ul>
        <p className="note mt-6">필터는 라이브러리 화면 단계(PLAN 7번)에서 열립니다.</p>
      </aside>

      <section className="min-w-0 px-6 py-8 sm:px-10">
        <AddReference>
          <div>
            <p className="note text-foreground">Library</p>
            <h1 className="mt-2 font-serif text-5xl font-light">The Index</h1>
          </div>
        </AddReference>

        <Suspense fallback={<p className="note mt-8">Loading references…</p>}>
          <ReferenceGrid />
        </Suspense>
      </section>
    </main>
  );
}

async function ReferenceGrid() {
  await requireSession();
  await connection();
  const items = await listReferences();

  if (items.length === 0) return <EmptyLibrary />;

  return (
    <>
      <p className="mt-6 font-mono text-[11px] tabular-nums">
        {String(items.length).padStart(3, "0")} <span className="text-muted">references · 최신순</span>
      </p>
      <div className="mt-4 grid grid-cols-2 gap-4 sm:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-5">
        {items.map((item) => (
          <ReferenceCard key={item.id} item={item} />
        ))}
      </div>
    </>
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
