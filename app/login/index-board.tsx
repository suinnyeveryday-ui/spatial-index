"use client";

import { useState } from "react";
import Image from "next/image";
import { IndexCard } from "@/app/components/index-card";
import { INDEX_CARDS, pad } from "@/app/components/index-cards";

// 로그인 화면의 카드 보드. 작은 카드나 검정 카드의 번호를 누르면 오른쪽 큰 카드가 그 장으로 바뀐다.
// intro 자리에는 서버에서 만든 제목과 로그인 양식이 들어온다.
export function IndexBoard({ intro }: { intro: React.ReactNode }) {
  const [active, setActive] = useState(0);
  const total = INDEX_CARDS.length;
  const card = INDEX_CARDS[active];
  const go = (step: number) => setActive((i) => (i + step + total) % total);
  const pick = (no: number) => setActive(no - 1);

  return (
    <div className="grid flex-1 grid-cols-1 lg:min-h-0 lg:grid-cols-[1.2fr_1fr_1fr]">
      {/* 첫째 칸: 제목·양식, 아래로 내려앉은 카드 */}
      <section className="flex flex-col border-line lg:min-h-0 lg:border-r">
        <div className="px-6 pb-10 pt-8 sm:px-10">{intro}</div>
        <div className="flex items-end gap-6 px-6 sm:px-10 lg:min-h-40 lg:flex-1 lg:pl-28 lg:pr-0">
          <span className="note mb-2 hidden lg:block">— {pad(3)}</span>
          <IndexCard
            card={INDEX_CARDS[2]}
            sizes="(min-width: 1024px) 22vw, 100vw"
            onSelect={() => pick(3)}
            active={active === 2}
            className="aspect-[4/3] w-full lg:aspect-auto lg:h-full"
          />
        </div>
      </section>

      {/* 둘째 칸: 정사각 카드와 검정 색인 카드 */}
      <section className="flex flex-col gap-6 border-line px-6 py-8 sm:px-10 lg:min-h-0 lg:border-r lg:px-0 lg:py-0">
        <IndexCard
          card={INDEX_CARDS[5]}
          sizes="(min-width: 1024px) 20vw, 100vw"
          onSelect={() => pick(6)}
          active={active === 5}
          priority
          className="aspect-square w-full lg:aspect-auto lg:flex-[1.1]"
        />
        <div className="flex flex-1 flex-col justify-between bg-foreground p-7 text-white lg:min-h-0">
          <div>
            <p className="font-serif text-2xl">The Index</p>
            <p className="mt-4 max-w-60 text-[13px] leading-relaxed text-white/70">
              URL 하나로 모으고, 빛·소재·밀도 같은 감각으로 다시 찾는 공간 레퍼런스 수첩.
            </p>
          </div>
          <div className="mt-10 flex items-end justify-between">
            <ol className="flex flex-col gap-1.5" aria-label="카드 번호">
              {INDEX_CARDS.map((c, i) => (
                <li key={c.no}>
                  <button
                    type="button"
                    onClick={() => setActive(i)}
                    aria-current={i === active}
                    className={`flex items-center gap-2 font-mono text-[10px] transition-colors ${i === active ? "text-white" : "text-white/35 hover:text-white/70"}`}
                  >
                    <span className={`h-px transition-all ${i === active ? "w-6 bg-white" : "w-3 bg-white/35"}`} />
                    {pad(c.no)}
                  </button>
                </li>
              ))}
            </ol>
            <p key={active} className="animate-fade-in font-serif text-7xl font-light leading-none">
              {pad(card.no)}
            </p>
          </div>
        </div>
      </section>

      {/* 셋째 칸: 넘겨 보는 큰 카드와 작은 카드 */}
      <section className="flex flex-col gap-6 px-6 pb-10 sm:px-10 lg:min-h-0 lg:px-8 lg:pb-8">
        <div className="hidden items-center justify-between pt-8 lg:flex">
          <span className="note text-foreground">Index of spaces</span>
          <span className="font-mono text-[11px] tabular-nums">
            {pad(card.no)} <span className="text-muted">/ {pad(total)}</span>
          </span>
        </div>

        <figure className="group relative aspect-[3/4] w-full overflow-hidden bg-surface lg:aspect-auto lg:min-h-0 lg:flex-1">
          <Image
            key={card.src}
            src={card.src}
            alt={card.title}
            fill
            sizes="(min-width: 1024px) 24vw, 100vw"
            style={{ objectPosition: card.position }}
            className="animate-fade-in object-cover transition-transform duration-1000 group-hover:scale-[1.03]"
          />
          <span className="absolute inset-0 bg-gradient-to-t from-black/60 via-black/0 to-black/0" />
          <span className="caption absolute left-0 top-0 bg-paper px-2.5 py-1.5 text-foreground">No. {pad(card.no)}</span>
          <figcaption key={active} className="animate-fade-in absolute inset-x-6 bottom-6 flex items-end justify-between gap-4 text-white">
            <span>
              <span className="block font-serif text-2xl leading-tight">{card.title}</span>
              <span className="mt-1 block font-serif text-sm italic text-white/75">{card.note}</span>
            </span>
          </figcaption>
          <div className="absolute bottom-6 right-6 flex gap-1">
            <ArrowButton label="이전 카드" onClick={() => go(-1)} dir="left" />
            <ArrowButton label="다음 카드" onClick={() => go(1)} dir="right" />
          </div>
        </figure>

        <IndexCard
          card={INDEX_CARDS[6]}
          sizes="(min-width: 1024px) 24vw, 100vw"
          onSelect={() => pick(7)}
          active={active === 6}
          className="aspect-[16/10] w-full lg:aspect-auto lg:h-36 lg:shrink-0"
        />
      </section>
    </div>
  );
}

function ArrowButton({ label, onClick, dir }: { label: string; onClick: () => void; dir: "left" | "right" }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      className="grid size-9 place-items-center text-white transition-colors hover:bg-white hover:text-foreground"
    >
      <svg width="14" height="14" viewBox="0 0 14 14" fill="none" aria-hidden>
        <path d={dir === "left" ? "M9 2 4 7l5 5" : "M5 2l5 5-5 5"} stroke="currentColor" strokeWidth="1.2" />
      </svg>
    </button>
  );
}
