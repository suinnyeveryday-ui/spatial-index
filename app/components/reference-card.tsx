import type { ReferenceCard as Ref } from "@/lib/references/store";
import { ANALYSIS_LABELS, COLLECT_LABELS, REVIEW_LABELS, refNo } from "@/lib/references/labels";

// 실제 레퍼런스 카드. 견본 카드(IndexCard)와 같은 색인 탭·떠오르는 반응을 쓰되, 아래에 세 가지 상태를 보여 준다.
// 이미지가 없는 링크(Link Only)는 종이 카드에 제목을 크게 적는다. 이미지 카드는 PLAN 5번에서 붙는다.
export function ReferenceCard({ item }: { item: Ref }) {
  const url = new URL(item.pageUrl);
  const host = url.hostname.replace(/^www\./, "");
  // 제목을 못 읽은 링크(PDF 등)는 주소의 마지막 부분을 이름으로 보여 준다
  const rawLast = url.pathname.split("/").filter(Boolean).pop() ?? "";
  let lastPart = rawLast;
  try {
    lastPart = decodeURIComponent(rawLast);
  } catch {
    // 잘못 인코딩된 주소는 그대로 보여 준다
  }
  const fallbackTitle = lastPart || host;
  return (
    <article
      id={`ref-${item.id}`}
      className="group relative flex aspect-[3/4] flex-col justify-between overflow-hidden border border-line bg-surface transition-[transform,box-shadow] duration-500 ease-out hover:-translate-y-1 hover:shadow-[0_18px_40px_-18px_rgba(0,0,0,0.35)] focus-within:-translate-y-1"
    >
      <div className="flex items-start justify-between">
        <span className="caption bg-paper px-2.5 py-1.5 text-foreground">{refNo(item.id)}</span>
        <a
          href={item.pageUrl}
          target="_blank"
          rel="noopener noreferrer nofollow"
          className="note px-3 py-1.5 opacity-0 transition-opacity hover:text-foreground focus-visible:opacity-100 group-hover:opacity-100"
          aria-label={`${refNo(item.id)} 원본 페이지 새 창으로 열기`}
        >
          Original ↗
        </a>
      </div>

      <div className="px-5">
        <p className="caption">{item.sourcePlatform ?? host}</p>
        <h3 className="mt-2 line-clamp-4 font-serif text-xl leading-snug break-words">{item.title ?? fallbackTitle}</h3>
        {item.collectNote && <p className="mt-3 line-clamp-2 text-[12px] leading-relaxed text-muted">{item.collectNote}</p>}
      </div>

      <dl className="flex flex-wrap gap-1 border-t border-line bg-paper px-3 py-2.5">
        <Badge label="수집" value={COLLECT_LABELS[item.collectStatus]} />
        <Badge label="분석" value={ANALYSIS_LABELS[item.analysisStatus]} tone={item.analysisStatus === "needs_review" ? "alert" : "muted"} />
        <Badge label="검토" value={REVIEW_LABELS[item.reviewStatus]} />
      </dl>
    </article>
  );
}

function Badge({ label, value, tone = "muted" }: { label: string; value: string; tone?: "muted" | "alert" }) {
  return (
    <div className={`flex items-center gap-1 px-1.5 py-0.5 font-mono text-[10px] ${tone === "alert" ? "bg-foreground text-white" : "text-muted"}`}>
      <dt className="sr-only">{label}</dt>
      <dd>{value}</dd>
    </div>
  );
}
