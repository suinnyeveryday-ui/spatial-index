import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { Bi } from "@/app/components/bi";
import { RemoteImage } from "@/app/components/remote-image";
import { attributeLabel, axisLabel, descriptiveLabel, layerLabel, pickLabel, plain, tagLabel, type TagDisplay } from "@/lib/display/labels";
import { getTagDisplay } from "@/lib/display/settings";
import { applies } from "@/lib/analysis/validate";
import { requireSession } from "@/lib/auth/session";
import { getReferenceDetail, type ReferenceDetail } from "@/lib/references/detail";
import { MAX_DESCRIPTIVE, MAX_STANDARD } from "@/lib/references/edit-rules";
import { descSearchHref, tagSearchHref } from "@/lib/references/filters";
import { ANALYSIS_LABELS, COLLECT_LABELS, REVIEW_LABELS, refNo } from "@/lib/references/labels";
import { REFERENCE_TYPE_LABELS, TAXONOMY, type RefType } from "@/lib/taxonomy";
import { AnalysisWatcher } from "../analysis-watcher";
import {
  addDescriptive,
  addTag,
  analyze,
  removeDescriptive,
  removeReference,
  removeTag,
  saveDescriptiveTranslation,
  saveInfo,
  saveNotes,
  saveTypes,
  toggleReviewed,
} from "./actions";
import { ActionForm, DeleteReference, RemoveButton, Submit } from "./forms";
import { TagAdder, type TagOption } from "./tag-adder";

export const metadata: Metadata = { title: "Reference · Spatial Index" };
export const maxDuration = 120;

// 레퍼런스 상세 (PLAN 10번). 왼쪽은 큰 이미지, 오른쪽은 색인 카드처럼 정보와 편집을 차례로 둔다.
// AI 태그는 검토하지 않아도 바로 검색에 쓰이고, 모든 입력은 선택 사항이다.

const tagById = new Map(TAXONOMY.tags.map((t) => [t.id, t]));
const axisById = new Map(TAXONOMY.axes.map((a) => [a.id, a]));
const attrById = new Map(TAXONOMY.attributes.map((a) => [a.id, a]));
const TYPES = Object.keys(REFERENCE_TYPE_LABELS) as RefType[];
const EVIDENCE_MARK = { visual: "V", interpretive: "I", metadata: "M" } as const;
const EVIDENCE_TITLE = { visual: "보이는 것 (Visual)", interpretive: "AI의 해석 (Interpretive)", metadata: "출처에 적힌 것 (Metadata)" } as const;
const CREDIT_ROLE: Record<string, string> = { architect: "Architect", designer: "Designer", brand: "Brand", photographer: "Photographer", place: "Place", other: "Credit" };

export default function ReferencePage({ params }: PageProps<"/library/[id]">) {
  return (
    <Suspense fallback={<p className="note px-6 py-10 sm:px-10">Loading…</p>}>
      <Detail params={params} />
    </Suspense>
  );
}

async function Detail({ params }: { params: PageProps<"/library/[id]">["params"] }) {
  await requireSession();
  await connection();
  const id = Number((await params).id);
  if (!Number.isInteger(id) || id <= 0) notFound();
  const [ref, display] = await Promise.all([getReferenceDetail(id), getTagDisplay()]);
  if (!ref) notFound();

  const host = new URL(ref.pageUrl).hostname.replace(/^www\./, "");
  const title = ref.title ?? fallbackTitle(ref.pageUrl, host);
  const analyzing = ref.analysisStatus === "pending" || ref.jobWaiting;

  return (
    <div className="px-6 py-8 sm:px-10">
      <AnalysisWatcher active={analyzing} />
      <nav className="note flex items-center gap-2" aria-label="위치">
        <Link href="/library" className="hover:text-foreground">← Library</Link>
        <span aria-hidden>/</span>
        <span>{refNo(ref.id)}</span>
      </nav>

      <div className="mt-6 grid gap-10 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
        <ImagePanel ref_={ref} title={title} />

        <div className="min-w-0 space-y-10">
          <Header ref_={ref} title={title} host={host} analyzing={analyzing} />
          <Types ref_={ref} />
          <StandardTags ref_={ref} display={display} />
          <Descriptive ref_={ref} display={display} />
          <Credits ref_={ref} />
          <Sensory ref_={ref} />
          <Notes ref_={ref} />
          <SourceInfo ref_={ref} host={host} />
          <History ref_={ref} />
          <section aria-label="레퍼런스 삭제" className="border-t border-line pt-6">
            <DeleteReference action={removeReference} id={ref.id} label={`${refNo(ref.id)} ${title}`} />
          </section>
        </div>
      </div>
    </div>
  );
}

/** 제목을 못 읽은 자료는 카드와 같이 주소의 마지막 부분을 이름으로 쓴다 */
function fallbackTitle(pageUrl: string, host: string): string {
  const last = new URL(pageUrl).pathname.split("/").filter(Boolean).pop() ?? "";
  try {
    return decodeURIComponent(last) || host;
  } catch {
    return last || host;
  }
}

function Section({ en, ko, children, aside }: { en: string; ko: string; children: React.ReactNode; aside?: React.ReactNode }) {
  return (
    <section aria-label={ko}>
      <div className="flex items-baseline justify-between gap-4 border-b border-foreground pb-2">
        <h2 className="font-serif text-xl">
          {en} <span className="ml-1 text-[13px] text-muted">{ko}</span>
        </h2>
        {aside && <span className="note">{aside}</span>}
      </div>
      <div className="mt-4">{children}</div>
    </section>
  );
}

function ImagePanel({ ref_: r, title }: { ref_: ReferenceDetail; title: string }) {
  const ratio = r.imageWidth && r.imageHeight ? `${r.imageWidth} / ${r.imageHeight}` : "4 / 3";
  return (
    <div className="lg:sticky lg:top-6 lg:self-start">
      {r.imageUrl ? (
        <figure>
          <div className="relative w-full overflow-hidden border border-line bg-surface" style={{ aspectRatio: ratio, maxHeight: "82vh" }}>
            <RemoteImage src={r.imageUrl} alt={title} fit="contain" eager />
            <span className="caption absolute left-0 top-0 bg-paper px-2.5 py-1.5 text-foreground">{refNo(r.id)}</span>
          </div>
          <figcaption className="note mt-2 flex flex-wrap justify-between gap-2">
            <span>{r.imageWidth && r.imageHeight ? `${r.imageWidth} × ${r.imageHeight}px · 원본 주소 참조` : "원본 주소 참조"}</span>
            <a href={r.imageUrl} target="_blank" rel="noopener noreferrer nofollow" className="hover:text-foreground">원본 이미지 크게 보기 ↗</a>
          </figcaption>
        </figure>
      ) : (
        <div className="relative grid aspect-[4/3] place-items-center border border-dashed border-line bg-paper px-8 text-center">
          <span className="caption absolute left-0 top-0 bg-paper px-2.5 py-1.5 text-foreground">{refNo(r.id)}</span>
          <div>
            <p className="font-serif text-2xl font-light">Link only</p>
            <p className="note mt-2">{r.collectNote ?? "이미지 없이 링크로 저장한 자료입니다."}</p>
          </div>
        </div>
      )}
    </div>
  );
}

function Status({ label, value, alert }: { label: string; value: string; alert?: boolean }) {
  return (
    <div className="border-l border-line pl-3">
      <dt className="caption">{label}</dt>
      <dd className={`mt-0.5 font-mono text-[12px] ${alert ? "bg-foreground px-1.5 text-white" : ""} inline-block`}>{value}</dd>
    </div>
  );
}

function Header({ ref_: r, title, host, analyzing }: { ref_: ReferenceDetail; title: string; host: string; analyzing: boolean }) {
  const reviewed = r.reviewStatus === "reviewed";
  const pending = r.analysisStatus === "pending";
  return (
    <header>
      <p className="caption">{r.sourcePlatform ?? host}</p>
      <h1 className="mt-2 font-serif text-[34px] leading-tight break-words">{title}</h1>

      {/* 수집·분석·검토는 서로 따로 진행된다 (PRD 3번) */}
      <dl className="mt-5 flex flex-wrap gap-x-6 gap-y-3">
        <Status label="수집 Collection" value={COLLECT_LABELS[r.collectStatus as keyof typeof COLLECT_LABELS]} />
        <Status label="분석 Analysis" value={analyzing ? "Analyzing…" : ANALYSIS_LABELS[r.analysisStatus as keyof typeof ANALYSIS_LABELS]} alert={r.analysisStatus === "needs_review"} />
        <Status label="검토 Review" value={REVIEW_LABELS[r.reviewStatus as keyof typeof REVIEW_LABELS]} />
      </dl>
      {r.analysisStatus === "needs_review" && r.needsReviewReason && (
        <p className="mt-3 border-l-2 border-foreground bg-paper px-3 py-2 text-[12px] leading-relaxed">
          {r.needsReviewReason}
          <span className="block text-muted">
            {r.needsReviewReason.startsWith("분석 실패") ? "재분석에 성공하면 풀립니다." : "유형이나 태그를 고치거나 검토 완료를 누르면 풀립니다."}
          </span>
        </p>
      )}
      {analyzing && <p className="note mt-3" role="status">분석 중입니다. 화면을 닫아도 계속되며, 끝나면 이 화면이 저절로 바뀝니다.</p>}

      <div className="mt-5 flex flex-wrap items-start gap-3">
        {analyzing ? (
          <span className="bg-foreground/60 px-4 py-2 font-serif text-[15px] italic text-white" aria-disabled>Analyzing…</span>
        ) : (
          <ActionForm action={analyze} id={r.id}>
            <Submit variant="solid">{pending ? "Analyze Now" : "Re-analyze"}</Submit>
          </ActionForm>
        )}
        <ActionForm action={toggleReviewed} id={r.id} hidden={{ reviewed: reviewed ? "0" : "1" }}>
          <Submit variant="line">{reviewed ? "✓ Reviewed" : "Mark as reviewed"}</Submit>
        </ActionForm>
        <a href={r.pageUrl} target="_blank" rel="noopener noreferrer nofollow" className="border border-line px-4 py-2 font-serif text-[15px] italic hover:border-foreground">
          Original page ↗
        </a>
      </div>
      <p className="note mt-2">
        {pending ? "Analyze Now: 대기 중인 이 자료를 가장 먼저 분석합니다." : "Re-analyze: 다시 분석해도 직접 고친 유형·태그·메모는 그대로 남습니다."} 사용량 한도 안에서만 실행됩니다.
      </p>
    </header>
  );
}

function Types({ ref_: r }: { ref_: ReferenceDetail }) {
  return (
    <Section en="Type" ko="유형" aside={r.primaryTypeBy === "user" ? "직접 정함" : r.primaryType ? "AI 분석" : "미분류"}>
      <p className="font-serif text-2xl">
        {r.primaryType ? REFERENCE_TYPE_LABELS[r.primaryType] : "Unclassified"}
        {r.secondaryTypes.length > 0 && <span className="ml-3 text-base text-muted">+ {r.secondaryTypes.map((t) => REFERENCE_TYPE_LABELS[t]).join(", ")}</span>}
      </p>
      <details className="mt-3">
        <summary className="note cursor-pointer hover:text-foreground">유형 바꾸기</summary>
        <ActionForm action={saveTypes} id={r.id} className="mt-3 space-y-3">
          <fieldset>
            <legend className="caption">Primary Type · 1개</legend>
            <div className="mt-2 flex flex-wrap gap-2">
              {TYPES.map((t) => (
                <label key={t} className="flex cursor-pointer items-center gap-1.5 border border-line px-2.5 py-1 text-[13px] has-[:checked]:border-foreground has-[:checked]:bg-foreground has-[:checked]:text-white">
                  <input type="radio" name="primary" value={t} defaultChecked={r.primaryType === t} className="sr-only" />
                  {REFERENCE_TYPE_LABELS[t]}
                </label>
              ))}
            </div>
          </fieldset>
          <fieldset>
            <legend className="caption">Secondary Types · 최대 2개, 선택</legend>
            <div className="mt-2 flex flex-wrap gap-2">
              {TYPES.map((t) => (
                <label key={t} className="flex cursor-pointer items-center gap-1.5 border border-line px-2.5 py-1 text-[13px] has-[:checked]:border-foreground">
                  <input type="checkbox" name="secondary" value={t} defaultChecked={r.secondaryTypes.includes(t)} className="accent-black" />
                  {REFERENCE_TYPE_LABELS[t]}
                </label>
              ))}
            </div>
          </fieldset>
          <Submit>Save type</Submit>
        </ActionForm>
      </details>
    </Section>
  );
}

function StandardTags({ ref_: r, display }: { ref_: ReferenceDetail; display: TagDisplay }) {
  // 4개 층위 → 하위 분류 축 순서로 묶는다
  const byAxis = new Map<string, ReferenceDetail["tags"]>();
  for (const t of r.tags) {
    const tag = tagById.get(t.tagId);
    if (!tag) continue;
    byAxis.set(tag.axisId, [...(byAxis.get(tag.axisId) ?? []), t]);
  }
  const options: TagOption[] = TAXONOMY.tags
    .filter((t) => {
      const ax = axisById.get(t.axisId)!;
      return !r.primaryType || applies(ax.attributeId, r.primaryType, r.secondaryTypes);
    })
    .map((t) => {
      const ax = axisById.get(t.axisId)!;
      const attr = attrById.get(ax.attributeId)!;
      return {
        id: t.id,
        label: tagLabel(t.id, display),
        // 영어·한국어 어느 쪽으로 찾아도 같은 태그 (TAXONOMY.md 2.4)
        terms: [t.name, t.labelKo ?? "", ...t.synonymsKo, attr.name, attr.labelKo, ax.name, ax.labelKo].join(" ").toLowerCase(),
        path: `${attributeLabel(attr.id, display).main} › ${axisLabel(ax.id, display).main}`,
        single: ax.selection === "single",
      };
    });

  return (
    <Section en="Standard Tags" ko="표준 태그" aside={`${r.tags.length} / ${MAX_STANDARD}`}>
      <p className="note mb-4">태그를 누르면 그 태그로 라이브러리를 찾습니다. V 보이는 것 · I 해석 · M 출처에 적힌 것 · ● 직접 고친 태그</p>
      <div className="space-y-5">
        {TAXONOMY.layers.map((layer) => {
          const axes = TAXONOMY.axes.filter((a) => attrById.get(a.attributeId)?.layerId === layer.id && byAxis.has(a.id));
          return (
            <div key={layer.id}>
              <h3 className="caption text-foreground">
                <Bi label={layerLabel(layer.id, display)} subClassName="!text-[11px] !ml-2 normal-case tracking-normal" />
              </h3>
              {axes.length === 0 ? (
                <p className="note mt-1">—</p>
              ) : (
                <dl className="mt-2 space-y-2">
                  {axes.map((ax) => (
                    <div key={ax.id} className="grid grid-cols-[minmax(0,9rem)_minmax(0,1fr)] gap-3 border-b border-line pb-2">
                      {/* 속성 › 축: 영어가 위, 한국어는 한 단계 작고 옅게 */}
                      <dt className="text-[12px] leading-snug text-foreground/80">
                        <Bi label={pickLabel(
                          attrById.get(ax.attributeId)?.name === ax.name ? ax.name : `${attrById.get(ax.attributeId)?.name} › ${ax.name}`,
                          attrById.get(ax.attributeId)?.labelKo === ax.labelKo ? ax.labelKo : `${attrById.get(ax.attributeId)?.labelKo} › ${ax.labelKo}`,
                          display,
                        )} stack subClassName="!text-[11px]" />
                      </dt>
                      <dd className="flex flex-wrap gap-1.5">
                        {byAxis.get(ax.id)!.map((t) => {
                          const label = tagLabel(t.tagId, display);
                          return (
                            <span key={t.tagId} className="inline-flex items-center border border-line bg-paper text-[12px]">
                              <Link href={tagSearchHref(t.tagId)} className="flex items-center gap-1.5 py-1 pl-2 hover:underline"
                                title={`${EVIDENCE_TITLE[t.evidence as keyof typeof EVIDENCE_TITLE]}${t.quote ? ` — “${t.quote}”` : ""}${t.role === "secondary" ? " · 보조" : ""}`}>
                                {t.createdBy === "user" && <span aria-label="직접 고친 태그" className="text-[8px]">●</span>}
                                <Bi label={label} subClassName="!text-[11px]" />
                                <span className="font-mono text-[9px] text-muted">{EVIDENCE_MARK[t.evidence as keyof typeof EVIDENCE_MARK]}{t.role === "secondary" ? "·2" : ""}</span>
                              </Link>
                              <RemoveButton action={removeTag} id={r.id} hidden={{ tagId: t.tagId }} label={`${plain(label)} 태그 빼기`} />
                            </span>
                          );
                        })}
                      </dd>
                    </div>
                  ))}
                </dl>
              )}
            </div>
          );
        })}
      </div>
      <div className="mt-5">
        <TagAdder action={addTag} id={r.id} options={options} current={r.tags.map((t) => t.tagId)} />
      </div>
    </Section>
  );
}

// 한 태그 = 원문 + 번역. 번역을 따로 등록하지 않고, 원문·번역 어느 쪽으로 찾아도 같은 태그가 나온다 (TAXONOMY.md 2.4)
function Descriptive({ ref_: r, display }: { ref_: ReferenceDetail; display: TagDisplay }) {
  const field = "min-w-0 flex-1 border border-line bg-transparent px-3 py-1.5 text-[13px] focus:border-foreground focus:outline-none";
  const missing = r.descriptive.filter((d) => !d.translation).length;
  return (
    <Section en="Descriptive Tags" ko="자유 태그" aside={`${r.descriptive.length} / ${MAX_DESCRIPTIVE}`}>
      {r.descriptive.length === 0 ? (
        <p className="note">아직 없습니다. 표준 태그에 없는 특징을 짧게 적을 수 있습니다.</p>
      ) : (
        <ul className="flex flex-wrap gap-1.5">
          {r.descriptive.map((d) => {
            const label = descriptiveLabel(d, display);
            return (
              <li key={d.normalized} className="inline-flex items-center border border-dashed border-foreground/40 text-[12px]">
                <Link href={descSearchHref(d.normalized)} className="py-1 pl-2 hover:underline" title={d.translation ? `${d.phrase} · ${d.translation}` : d.phrase}>
                  {d.createdBy === "user" && <span aria-label="직접 붙인 태그" className="mr-1 text-[8px]">●</span>}
                  <Bi label={label} className={label.mainLang === "en" ? "font-serif text-[13px] italic" : ""} subClassName="!text-[11px]" />
                </Link>
                <RemoveButton action={removeDescriptive} id={r.id} hidden={{ normalized: d.normalized }} label={`${plain(label)} 빼기`} />
              </li>
            );
          })}
        </ul>
      )}
      {r.descriptive.length < MAX_DESCRIPTIVE && (
        <ActionForm action={addDescriptive} id={r.id} className="mt-3">
          <div className="flex flex-wrap gap-2">
            <input name="phrase" maxLength={60} placeholder="문구 (영어·한국어): spiral stair" aria-label="Descriptive Tag 추가" className={field} />
            <input name="translation" maxLength={60} placeholder="번역 · 선택: 나선 계단" aria-label="다른 언어 번역 (선택)" className={field} />
            <Submit variant="line" className="!py-1.5">Add</Submit>
          </div>
          <p className="note mt-1.5">적은 언어 그대로 저장합니다. 번역은 같은 태그의 다른 언어 표기라 따로 세지 않습니다.</p>
        </ActionForm>
      )}
      {r.descriptive.length > 0 && (
        <details className="mt-3">
          <summary className="note cursor-pointer hover:text-foreground">
            번역 고치기{missing > 0 ? ` · 번역 없는 태그 ${missing}개` : ""}
          </summary>
          <ul className="mt-2 space-y-2">
            {r.descriptive.map((d) => (
              <li key={d.normalized}>
                <ActionForm action={saveDescriptiveTranslation} id={r.id} hidden={{ normalized: d.normalized }}>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="w-40 shrink-0 truncate text-[12px]" lang={d.lang}>{d.phrase}</span>
                    <input name="translation" maxLength={60} defaultValue={d.translation ?? ""} placeholder={d.lang === "en" ? "한국어 번역" : "English translation"}
                      aria-label={`${d.phrase} 번역`} className={field} />
                    <Submit variant="line" className="!py-1.5">Save</Submit>
                  </div>
                </ActionForm>
              </li>
            ))}
          </ul>
        </details>
      )}
    </Section>
  );
}

function Credits({ ref_: r }: { ref_: ReferenceDetail }) {
  return (
    <Section en="Credits" ko="건축가·디자이너·브랜드">
      {r.credits.length === 0 ? (
        <p className="note">출처에 적힌 이름이 없습니다. AI는 이름을 추측하지 않습니다.</p>
      ) : (
        <dl className="space-y-1.5">
          {r.credits.map((c) => (
            <div key={c.id + c.role} className="flex gap-3 text-[13px]">
              <dt className="w-24 shrink-0 text-muted">{CREDIT_ROLE[c.role] ?? c.role}</dt>
              <dd title={c.quote ? `출처: “${c.quote}”` : undefined}>{c.name}</dd>
            </div>
          ))}
        </dl>
      )}
    </Section>
  );
}

function Sensory({ ref_: r }: { ref_: ReferenceDetail }) {
  const scored = r.sensory.filter((s) => s.state === "scored" && s.score);
  if (scored.length === 0) return null;
  const nameOf = new Map(TAXONOMY.sensoryDimensions.map((d) => [d.id, d]));
  return (
    <Section en="Sensory Profile" ko="감각 프로필 · AI 상대 평가 1–5">
      <dl className="grid gap-x-6 gap-y-2 sm:grid-cols-2">
        {scored.map((s) => {
          const dim = nameOf.get(s.dimension);
          return (
            <div key={s.dimension} title={dim?.criteria[(s.score ?? 1) - 1]}>
              <dt className="flex justify-between text-[12px]">
                <span>{dim?.name ?? s.dimension}</span>
                <span className="font-mono text-muted">{s.score}</span>
              </dt>
              <dd className="mt-1 flex gap-0.5" aria-label={`${s.score} / 5`}>
                {[1, 2, 3, 4, 5].map((n) => (
                  <span key={n} className={`h-1 flex-1 ${n <= (s.score ?? 0) ? "bg-foreground" : "bg-line"}`} />
                ))}
              </dd>
            </div>
          );
        })}
      </dl>
    </Section>
  );
}

function Notes({ ref_: r }: { ref_: ReferenceDetail }) {
  const field = "mt-1.5 w-full border border-line bg-transparent px-3 py-2 text-[13px] leading-relaxed focus:border-foreground focus:outline-none";
  return (
    <Section en="Notes" ko="메모 · 선택">
      <ActionForm action={saveNotes} id={r.id} className="space-y-4">
        <label className="block">
          <span className="text-[13px]">저장 이유</span>
          <span className="note ml-2">어떤 요소(빛, 소재, 밀도…) 때문에 골랐나요?</span>
          <textarea name="saveReason" rows={2} maxLength={2000} defaultValue={r.saveReason ?? ""} className={field} />
        </label>
        <label className="block">
          <span className="text-[13px]">디자인 메모</span>
          <span className="note ml-2">디자인 의도, 적용할 곳 등</span>
          <textarea name="designMemo" rows={4} maxLength={4000} defaultValue={r.designMemo ?? ""} className={field} />
        </label>
        <div className="flex items-center gap-4">
          <Submit>Save notes</Submit>
          <span className="note">메모는 AE/static 내부용이며 AI에 보내지 않습니다.</span>
        </div>
      </ActionForm>
    </Section>
  );
}

function SourceInfo({ ref_: r, host }: { ref_: ReferenceDetail; host: string }) {
  const field = "mt-1 w-full border border-line bg-transparent px-3 py-1.5 text-[13px] focus:border-foreground focus:outline-none";
  const row = (k: string, v: React.ReactNode) => (
    <div className="grid grid-cols-[6.5rem_minmax(0,1fr)] gap-3 border-b border-line py-2 text-[13px]">
      <dt className="text-muted">{k}</dt>
      <dd className="min-w-0 break-words">{v}</dd>
    </div>
  );
  const none = <span className="text-muted">정보 없음</span>;
  return (
    <Section en="Source" ko="출처">
      <dl>
        {row("원본 URL", <a href={r.pageUrl} target="_blank" rel="noopener noreferrer nofollow" className="underline underline-offset-2 hover:opacity-60">{r.pageUrl}</a>)}
        {row("출처", r.sourcePlatform ?? host)}
        {row("업로더", r.uploader ?? none)}
        {row("원작자", r.originalAuthor ?? none)}
        {row("라이선스", r.license ?? <span className="text-muted">정보 없음 · 원본 이용 조건을 확인하세요</span>)}
        {r.imageUrl && row("이미지 URL", <a href={r.imageUrl} target="_blank" rel="noopener noreferrer nofollow" className="break-all text-muted hover:text-foreground">{r.imageUrl}</a>)}
        {r.sources.length > 0 &&
          row(
            "추가 출처",
            <ul className="space-y-1">
              {r.sources.map((s) => (
                <li key={s.pageUrl}>
                  <a href={s.pageUrl} target="_blank" rel="noopener noreferrer nofollow" className="break-all underline underline-offset-2 hover:opacity-60">
                    {s.sourcePlatform ?? new URL(s.pageUrl).hostname}
                  </a>
                </li>
              ))}
            </ul>,
          )}
        {row("저장한 날", r.createdAt.toLocaleDateString("ko-KR", { timeZone: "Asia/Seoul" }))}
        {r.description && row("설명", <span className="text-muted">{r.description}</span>)}
      </dl>
      <details className="mt-3">
        <summary className="note cursor-pointer hover:text-foreground">제목·원작자·라이선스 고치기</summary>
        <ActionForm action={saveInfo} id={r.id} className="mt-3 space-y-3">
          <label className="block text-[13px]">제목<input name="title" maxLength={300} defaultValue={r.title ?? ""} className={field} /></label>
          <label className="block text-[13px]">원작자<input name="originalAuthor" maxLength={200} defaultValue={r.originalAuthor ?? ""} className={field} /></label>
          <label className="block text-[13px]">라이선스<input name="license" maxLength={200} defaultValue={r.license ?? ""} placeholder="예: CC BY 4.0, 내부 참고용" className={field} /></label>
          <Submit>Save info</Submit>
        </ActionForm>
      </details>
    </Section>
  );
}

function History({ ref_: r }: { ref_: ReferenceDetail }) {
  const j = r.lastJob;
  if (!j) return null;
  return (
    <p className="note">
      마지막 분석: {j.finishedAt ? j.finishedAt.toLocaleString("ko-KR", { timeZone: "Asia/Seoul" }) : "—"} · {j.model ?? "—"}
      {j.cost !== null ? ` · $${j.cost.toFixed(4)}` : ""}
      {j.status === "failed" && j.error ? ` · 실패: ${j.error}` : ""}
      {r.userEditedAt ? ` · 마지막 직접 수정 ${r.userEditedAt.toLocaleDateString("ko-KR", { timeZone: "Asia/Seoul" })}` : ""}
    </p>
  );
}
