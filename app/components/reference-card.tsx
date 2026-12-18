import Link from "next/link";
import type { ReferenceCard as Ref } from "@/lib/references/store";
import { ANALYSIS_LABELS, COLLECT_LABELS, REVIEW_LABELS, refNo } from "@/lib/references/labels";
import { REFERENCE_TYPE_LABELS } from "@/lib/taxonomy";
import { tagLabel, type TagDisplay } from "@/lib/display/labels";
import { Bi } from "./bi";
import { RemoteImage } from "./remote-image";

// 실제 레퍼런스 카드. 견본 카드(IndexCard)와 같은 색인 탭·떠오르는 반응을 쓰되, 아래에 세 가지 상태를 보여 준다.
// 이미지가 있으면 사진 위에 제목을, 없으면(Link Only) 종이 카드에 제목을 크게 적는다.
export function ReferenceCard({ item, display }: { item: Ref; display: TagDisplay }) {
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
  const title = item.title ?? (lastPart || host);
  const source = item.sourcePlatform ?? host;

  return (
    <article
      id={`ref-${item.id}`}
      className="group relative flex flex-col overflow-hidden border border-line bg-paper transition-[transform,box-shadow] duration-500 ease-out hover:-translate-y-1 hover:shadow-[0_18px_40px_-18px_rgba(0,0,0,0.35)] focus-within:-translate-y-1"
    >
      <div className="relative aspect-[3/4] overflow-hidden bg-surface">
        {item.imageUrl ? (
          <>
            <RemoteImage src={item.imageUrl} alt={title} className="transition-transform duration-700 ease-out group-hover:scale-[1.05]" />
            <span className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/65 via-black/0 to-black/0" />
            <CropMarks />
            <div className="pointer-events-none absolute inset-x-4 bottom-4 text-white">
              <p className="caption text-white/70">{source}</p>
              <h3 className="mt-1 line-clamp-2 font-serif text-lg leading-snug break-words">{title}</h3>
            </div>
          </>
        ) : (
          <div className="absolute inset-0 flex flex-col justify-center px-5">
            <p className="caption">{source}</p>
            <h3 className="mt-2 line-clamp-4 font-serif text-xl leading-snug break-words">{title}</h3>
            {item.collectNote && <p className="mt-3 line-clamp-3 text-[12px] leading-relaxed text-muted">{item.collectNote}</p>}
          </div>
        )}

        {/* 카드 전체를 누르면 상세 화면으로 간다. 원본 링크는 그 위에 따로 둔다 */}
        <Link href={`/library/${item.id}`} className="absolute inset-0 z-[1]" aria-label={`${refNo(item.id)} ${title} 상세 보기`} />
        <span className="caption absolute left-0 top-0 bg-paper px-2.5 py-1.5 text-foreground">{refNo(item.id)}</span>
        <a
          href={item.pageUrl}
          target="_blank"
          rel="noopener noreferrer nofollow"
          className="note absolute right-0 top-0 z-[2] bg-paper px-3 py-1.5 opacity-0 transition-opacity hover:text-foreground focus-visible:opacity-100 group-hover:opacity-100"
          aria-label={`${refNo(item.id)} 원본 페이지 새 창으로 열기`}
        >
          Original ↗
        </a>
        {item.sourceCount > 0 && (
          <span className="absolute right-0 top-8 bg-paper/90 px-2 py-1 font-mono text-[10px] text-muted">+{item.sourceCount} sources</span>
        )}
      </div>

      {(item.primaryType || item.tagIds.length > 0 || item.needsReviewReason) && (
        <div className="space-y-1.5 border-t border-line px-3 pt-2.5">
          {item.primaryType && (
            <p className="caption text-foreground">
              {REFERENCE_TYPE_LABELS[item.primaryType as keyof typeof REFERENCE_TYPE_LABELS]}
              {item.creditNames.length > 0 && <span className="ml-2 normal-case tracking-normal text-muted">{item.creditNames.join(", ")}</span>}
            </p>
          )}
          {item.tagIds.length > 0 && (
            // 병기일 때 한국어는 더 옅게: 영어 표준 이름이 먼저 읽히게 한다
            <p className="line-clamp-2 text-[11px] leading-relaxed text-foreground/70">
              {item.tagIds.map((id, i) => (
                <span key={id}>
                  {i > 0 && <span className="text-muted/60" aria-hidden> · </span>}
                  <Bi label={tagLabel(id, display)} subClassName="!text-[10px] !ml-1 text-muted/80" />
                </span>
              ))}
            </p>
          )}
          {item.analysisStatus === "needs_review" && item.needsReviewReason && (
            <p className="line-clamp-2 text-[11px] leading-relaxed text-foreground">{item.needsReviewReason}</p>
          )}
        </div>
      )}

      <dl className="flex flex-wrap gap-1 px-3 py-2.5">
        <Badge label="수집" value={COLLECT_LABELS[item.collectStatus]} />
        <Badge label="분석" value={ANALYSIS_LABELS[item.analysisStatus]} tone={item.analysisStatus === "needs_review" ? "alert" : "muted"} />
        <Badge label="검토" value={REVIEW_LABELS[item.reviewStatus]} />
      </dl>
    </article>
  );
}

function CropMarks() {
  return (
    <span aria-hidden className="pointer-events-none absolute inset-4 opacity-0 transition-all duration-500 group-hover:inset-3 group-hover:opacity-100">
      <span className="absolute left-0 top-8 size-3 border-l border-t border-white" />
      <span className="absolute right-0 top-8 size-3 border-r border-t border-white" />
      <span className="absolute bottom-0 left-0 size-3 border-b border-l border-white" />
      <span className="absolute bottom-0 right-0 size-3 border-b border-r border-white" />
    </span>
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
