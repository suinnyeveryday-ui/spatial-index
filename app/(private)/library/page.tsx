import type { Metadata } from "next";
import { IndexCard } from "@/app/components/index-card";
import { INDEX_CARDS } from "@/app/components/index-cards";

export const metadata: Metadata = { title: "Library · Spatial Index" };

// 라이브러리 화면의 빈 틀. 왼쪽 필터 + 오른쪽 카드 격자는 PLAN 6번에서 실제 레퍼런스로 채운다.
export default function LibraryPage() {
  return (
    <main className="grid flex-1 grid-cols-1 md:grid-cols-[220px_1fr]">
      <aside className="border-line px-6 py-8 sm:px-10 md:border-r md:px-8" aria-label="필터">
        <p className="caption">Filter</p>
        <ul className="mt-5">
          {["Type", "Light", "Material", "Credits", "Status"].map((name, i) => (
            <li key={name} className="flex items-baseline justify-between border-b border-line py-3">
              <span className="font-serif text-lg">{name}</span>
              <span className="font-mono text-[10px] text-muted">{String(i + 1).padStart(2, "0")}</span>
            </li>
          ))}
        </ul>
        <p className="note mt-6">필터는 레퍼런스가 쌓이면 열립니다.</p>
      </aside>

      <section className="px-6 py-8 sm:px-10">
        <div className="flex items-end justify-between border-b border-line pb-6">
          <div>
            <p className="note text-foreground">Library</p>
            <h1 className="mt-2 font-serif text-5xl font-light">The Index</h1>
          </div>
          <p className="font-mono text-[11px] tabular-nums">
            00 <span className="text-muted">references</span>
          </p>
        </div>

        <div className="mt-8 grid gap-8 lg:grid-cols-[1fr_1.4fr]">
          <div className="flex flex-col justify-between bg-foreground p-8 text-white">
            <div>
              <p className="caption text-white/50">No. 00 · Empty</p>
              <p className="mt-5 font-serif text-3xl leading-tight">아직 저장된 레퍼런스가 없습니다.</p>
              <p className="mt-4 text-[13px] leading-relaxed text-white/65">
                URL로 레퍼런스를 모으는 기능은 다음 단계에서 열립니다. 저장한 공간은 이곳에 색인 카드로 쌓입니다.
              </p>
            </div>
            <p className="mt-12 font-serif text-7xl font-light leading-none">00</p>
          </div>

          {/* 카드가 어떻게 쌓일지 보여 주는 견본. 실제 데이터가 아니다. */}
          <div aria-label="카드 견본" className="grid grid-cols-3 gap-3">
            {INDEX_CARDS.slice(0, 6).map((card) => (
              <IndexCard key={card.no} card={card} sizes="(min-width: 1024px) 16vw, 33vw" className="aspect-[3/4]" />
            ))}
          </div>
        </div>
        <p className="note mt-4 text-right">Sample cards · AE/static archive</p>
      </section>
    </main>
  );
}
