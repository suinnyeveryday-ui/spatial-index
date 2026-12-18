import Image from "next/image";
import { pad, type IndexCardData } from "./index-cards";

// 인덱스 카드 한 장. 마우스를 올리거나 키보드로 고르면 살짝 떠오르고, 사진이 확대되며 모서리 재단 표시가 나타난다.
// onSelect가 있으면 눌러서 고를 수 있는 버튼이 된다.
export function IndexCard({
  card,
  sizes,
  className = "",
  onSelect,
  active = false,
  priority = false,
  tab,
}: {
  card: IndexCardData;
  sizes: string;
  className?: string;
  onSelect?: () => void;
  active?: boolean;
  priority?: boolean;
  /** 색인 탭 글자. 견본 카드는 "Sample 01"처럼 실제 번호와 구분한다 */
  tab?: string;
}) {
  const body = (
    <>
      <Image
        src={card.src}
        alt={card.title}
        fill
        sizes={sizes}
        priority={priority}
        style={{ objectPosition: card.position }}
        className="object-cover transition-transform duration-700 ease-out group-hover:scale-[1.05] group-focus-visible:scale-[1.05]"
      />
      <span className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/0 to-black/0" />

      {/* 수첩 색인 탭 */}
      <span className="caption absolute left-0 top-0 bg-paper px-2.5 py-1.5 text-foreground">
        {tab ?? `No. ${pad(card.no)}`}
      </span>

      {/* 모서리 재단 표시: 올렸을 때만 */}
      <span aria-hidden className="pointer-events-none absolute inset-4 opacity-0 transition-all duration-500 group-hover:inset-3 group-hover:opacity-100 group-focus-visible:inset-3 group-focus-visible:opacity-100">
        <span className="absolute left-0 top-0 size-3 border-l border-t border-white" />
        <span className="absolute right-0 top-0 size-3 border-r border-t border-white" />
        <span className="absolute bottom-0 left-0 size-3 border-b border-l border-white" />
        <span className="absolute bottom-0 right-0 size-3 border-b border-r border-white" />
      </span>

      <span className="absolute inset-x-5 bottom-5 text-left text-white">
        <span className="block font-serif text-xl leading-tight">{card.title}</span>
        <span className="mt-1 block font-serif text-sm italic text-white/0 transition-colors duration-500 group-hover:text-white/80 group-focus-visible:text-white/80">
          {card.note}
        </span>
      </span>
    </>
  );

  const base = `group relative block overflow-hidden bg-surface outline-none transition-[transform,box-shadow] duration-500 ease-out hover:-translate-y-1 hover:shadow-[0_18px_40px_-18px_rgba(0,0,0,0.45)] focus-visible:-translate-y-1 focus-visible:ring-1 focus-visible:ring-foreground ${active ? "ring-1 ring-foreground" : ""} ${className}`;

  if (onSelect) {
    return (
      <button type="button" onClick={onSelect} aria-pressed={active} aria-label={`${pad(card.no)} ${card.title} 크게 보기`} className={`${base} cursor-pointer`}>
        {body}
      </button>
    );
  }
  return <figure className={base}>{body}</figure>;
}
