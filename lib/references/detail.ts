import "server-only";
import { getSql } from "@/lib/db";
import { TAXONOMY, type RefType } from "@/lib/taxonomy";
import { isKorean } from "@/lib/display/labels";
import { checkAddTag, cleanDescriptive, MAX_DESCRIPTIVE } from "./edit-rules";

// 레퍼런스 상세 읽기와 사용자 수정 (PLAN 10번)
// 사용자 수정은 항상 분석 결과보다 우선한다 (D-047):
// - 사용자가 정한 유형은 primary_type_by = 'user'로 표시해 재분석이 바꾸지 않는다
// - 사용자가 붙인 태그는 created_by = 'user', 지운 태그는 제외 목록에 남겨 재분석이 다시 붙이지 않는다
// - 메모(저장 이유·디자인 메모)는 AI에 보내지 않는다

const REF_TYPES: RefType[] = ["space", "material", "graphic", "object", "archive", "concept"];
const tagById = new Map(TAXONOMY.tags.map((t) => [t.id, t]));

function sqlOrThrow() {
  const sql = getSql();
  if (!sql) throw new Error("DATABASE_URL 환경 변수가 없습니다.");
  return sql;
}

export type DetailTag = { tagId: string; role: string; evidence: string; quote: string | null; createdBy: "ai" | "user" };
export type ReferenceDetail = {
  id: number;
  title: string | null;
  description: string | null;
  sourcePlatform: string | null;
  pageUrl: string;
  imageUrl: string | null;
  imageWidth: number | null;
  imageHeight: number | null;
  uploader: string | null;
  originalAuthor: string | null;
  license: string | null;
  collectStatus: string;
  collectNote: string | null;
  analysisStatus: string;
  needsReviewReason: string | null;
  reviewStatus: string;
  primaryType: RefType | null;
  primaryTypeBy: "ai" | "user";
  secondaryTypes: RefType[];
  saveReason: string | null;
  designMemo: string | null;
  createdAt: Date;
  userEditedAt: Date | null;
  tags: DetailTag[];
  descriptive: { phrase: string; normalized: string; lang: "en" | "ko"; translation: string | null; createdBy: string }[];
  credits: { id: number; name: string; role: string; quote: string | null }[];
  sources: { pageUrl: string; imageUrl: string | null; sourcePlatform: string | null }[];
  sensory: { dimension: string; score: number | null; state: string }[];
  lastJob: { status: string; model: string | null; finishedAt: Date | null; error: string | null; cost: number | null } | null;
  jobWaiting: boolean;
};

export async function getReferenceDetail(id: number): Promise<ReferenceDetail | null> {
  const sql = sqlOrThrow();
  const [r] = await sql`select * from reference_items where id = ${id}`;
  if (!r) return null;
  const [secondary, tags, descriptive, credits, sources, sensory, jobs] = await Promise.all([
    sql`select ref_type from reference_secondary_types where reference_id = ${id} order by ref_type`,
    sql`select tag_id, role, evidence, evidence_quote, created_by from reference_tags where reference_id = ${id}`,
    sql`select phrase, normalized, lang, translation, created_by from descriptive_tags where reference_id = ${id} order by id`,
    sql`select ce.id, ce.name, rc.role, rc.evidence_quote from reference_credits rc join credit_entities ce on ce.id = rc.entity_id
        where rc.reference_id = ${id} order by ce.name`,
    sql`select page_url, image_url, source_platform from reference_sources where reference_id = ${id} order by id`,
    sql`select dimension_id, score, state from sensory_scores where reference_id = ${id}`,
    sql`select status, model, finished_at, error, cost_usd from analysis_jobs where reference_id = ${id} order by id desc limit 5`,
  ]);
  const last = jobs.find((j) => j.status !== "queued" && j.status !== "running") ?? null;
  return {
    id: Number(r.id),
    title: r.title,
    description: r.description,
    sourcePlatform: r.source_platform,
    pageUrl: r.page_url,
    imageUrl: r.image_url,
    imageWidth: r.image_width,
    imageHeight: r.image_height,
    uploader: r.uploader,
    originalAuthor: r.original_author,
    license: r.license,
    collectStatus: r.collect_status,
    collectNote: r.collect_note,
    analysisStatus: r.analysis_status,
    needsReviewReason: r.needs_review_reason,
    reviewStatus: r.review_status,
    primaryType: r.primary_type,
    primaryTypeBy: r.primary_type_by,
    secondaryTypes: secondary.map((s) => s.ref_type),
    saveReason: r.save_reason,
    designMemo: r.user_memo,
    createdAt: new Date(r.created_at),
    userEditedAt: r.user_edited_at ? new Date(r.user_edited_at) : null,
    tags: tags.map((t) => ({ tagId: t.tag_id, role: t.role, evidence: t.evidence, quote: t.evidence_quote, createdBy: t.created_by })),
    descriptive: descriptive.map((d) => ({ phrase: d.phrase, normalized: d.normalized, lang: d.lang, translation: d.translation, createdBy: d.created_by })),
    credits: credits.map((c) => ({ id: Number(c.id), name: c.name, role: c.role, quote: c.evidence_quote })),
    sources: sources.map((s) => ({ pageUrl: s.page_url, imageUrl: s.image_url, sourcePlatform: s.source_platform })),
    sensory: sensory.map((s) => ({ dimension: s.dimension_id, score: s.score, state: s.state })),
    lastJob: last ? { status: last.status, model: last.model, finishedAt: last.finished_at ? new Date(last.finished_at) : null, error: last.error, cost: last.cost_usd === null ? null : Number(last.cost_usd) } : null,
    jobWaiting: jobs.some((j) => j.status === "queued" || j.status === "running"),
  };
}

export type EditResult = { ok: boolean; message: string };
const done = (message: string): EditResult => ({ ok: true, message });
const fail = (message: string): EditResult => ({ ok: false, message });

const touch = (id: number) => sqlOrThrow()`update reference_items set user_edited_at = now(), updated_at = now() where id = ${id}`;

/**
 * Needs Review는 원인이 풀릴 때만 바뀐다 (PLAN 10번).
 * 분류가 불확실했던 자료는 사용자가 유형·태그를 고치거나 확인하면 Indexed(이미지 없으면 Metadata Only)로 바꾼다.
 * 분석 실패는 재분석에 성공해야 풀린다.
 */
async function resolveClassificationReview(id: number) {
  await sqlOrThrow()`
    update reference_items
    set analysis_status = case when image_url is null then 'metadata_only' else 'indexed' end, needs_review_reason = null
    where id = ${id} and analysis_status = 'needs_review' and coalesce(needs_review_reason, '') not like '분석 실패%'`;
}

const clean = (v: FormDataEntryValue | null, max: number) => {
  const s = typeof v === "string" ? v.trim() : "";
  return s ? s.slice(0, max) : null;
};

export async function updateInfo(id: number, form: FormData): Promise<EditResult> {
  await sqlOrThrow()`update reference_items set title = ${clean(form.get("title"), 300)},
    original_author = ${clean(form.get("originalAuthor"), 200)}, license = ${clean(form.get("license"), 200)},
    user_edited_at = now(), updated_at = now() where id = ${id}`;
  return done("정보를 저장했습니다.");
}

export async function updateNotes(id: number, form: FormData): Promise<EditResult> {
  await sqlOrThrow()`update reference_items set save_reason = ${clean(form.get("saveReason"), 2000)},
    user_memo = ${clean(form.get("designMemo"), 4000)}, user_edited_at = now(), updated_at = now() where id = ${id}`;
  return done("메모를 저장했습니다.");
}

export async function setTypes(id: number, primaryRaw: string, secondaryRaw: string[]): Promise<EditResult> {
  const primary = REF_TYPES.includes(primaryRaw as RefType) ? (primaryRaw as RefType) : null;
  const secondary = [...new Set(secondaryRaw)].filter((t): t is RefType => REF_TYPES.includes(t as RefType) && t !== primary);
  if (secondary.length > 2) return fail("Secondary Types는 최대 2개입니다.");
  if (!primary && secondary.length) return fail("Primary Type을 먼저 골라 주세요.");
  const sql = sqlOrThrow();
  await sql.transaction([
    sql`update reference_items set primary_type = ${primary}, primary_type_by = 'user', user_edited_at = now(), updated_at = now() where id = ${id}`,
    sql`delete from reference_secondary_types where reference_id = ${id}`,
    ...secondary.map((t) => sql`insert into reference_secondary_types (reference_id, ref_type) values (${id}, ${t})`),
  ]);
  if (primary) await resolveClassificationReview(id);
  return done("유형을 저장했습니다. 재분석해도 바뀌지 않습니다.");
}

export async function addTag(id: number, tagId: string): Promise<EditResult> {
  const sql = sqlOrThrow();
  const [[ref], current, secondary] = await Promise.all([
    sql`select primary_type from reference_items where id = ${id}`,
    sql`select tag_id from reference_tags where reference_id = ${id}`,
    sql`select ref_type from reference_secondary_types where reference_id = ${id}`,
  ]);
  if (!ref) return fail("레퍼런스를 찾을 수 없습니다.");
  const check = checkAddTag(
    current.map((t) => t.tag_id as string),
    tagId,
    { primary: ref.primary_type, secondary: secondary.map((s) => s.ref_type) },
  );
  if (!check.ok) return fail(check.error);
  const tag = tagById.get(tagId)!;
  const evidence = tag.evidence.includes("visual") ? "visual" : tag.evidence[0];
  await sql.transaction([
    ...check.remove.flatMap((old) => [
      sql`delete from reference_tags where reference_id = ${id} and tag_id = ${old}`,
      sql`insert into reference_tag_exclusions (reference_id, tag_id) values (${id}, ${old}) on conflict do nothing`,
    ]),
    sql`delete from reference_tag_exclusions where reference_id = ${id} and tag_id = ${tagId}`,
    sql`insert into reference_tags (reference_id, tag_id, role, evidence, created_by, taxonomy_version)
        values (${id}, ${tagId}, 'primary', ${evidence}, 'user', ${TAXONOMY.version})`,
  ]);
  await touch(id);
  await resolveClassificationReview(id);
  const replaced = check.remove.map((r) => tagById.get(r)?.name).filter(Boolean);
  return done(replaced.length ? `${replaced.join(", ")} → ${tag.name}(으)로 바꿨습니다.` : `${tag.name} 태그를 붙였습니다.`);
}

export async function removeTag(id: number, tagId: string): Promise<EditResult> {
  const sql = sqlOrThrow();
  await sql.transaction([
    sql`delete from reference_tags where reference_id = ${id} and tag_id = ${tagId}`,
    sql`insert into reference_tag_exclusions (reference_id, tag_id) values (${id}, ${tagId}) on conflict do nothing`,
  ]);
  await touch(id);
  await resolveClassificationReview(id);
  return done(`${tagById.get(tagId)?.name ?? "태그"}를 뺐습니다. 재분석해도 다시 붙지 않습니다.`);
}

/** 번역 정리: 비었거나 원문과 같으면 없음(null), 60자 넘으면 오류 */
function cleanTranslation(raw: string, phrase: string): { ok: true; value: string | null } | { ok: false; error: string } {
  const t = raw.normalize("NFKC").replace(/\s+/g, " ").trim();
  if (!t || t.toLowerCase() === phrase.toLowerCase()) return { ok: true, value: null };
  if (t.length > 60) return { ok: false, error: "번역은 60자 이하로 적어 주세요." };
  return { ok: true, value: t };
}

/**
 * Descriptive Tag 붙이기. 원문은 적은 언어 그대로 두고(한글이 있으면 ko), 다른 언어 번역은 선택으로 함께 저장한다.
 * 원문이나 번역이 이미 있는 태그의 원문·번역과 같으면 같은 태그로 보고 막는다.
 */
export async function addDescriptive(id: number, raw: string, rawTranslation = ""): Promise<EditResult> {
  const c = cleanDescriptive(raw);
  if (!c.ok) return fail(c.error);
  const tr = cleanTranslation(rawTranslation, c.phrase);
  if (!tr.ok) return fail(tr.error);
  const keys = [c.normalized, tr.value?.toLowerCase()].filter((k): k is string => !!k);
  const sql = sqlOrThrow();
  const [row] = await sql`select count(*)::int n,
      bool_or(normalized = any(${keys}::text[]) or lower(translation) = any(${keys}::text[])) dup
    from descriptive_tags where reference_id = ${id}`;
  if (row.dup) return fail("이미 있는 Descriptive Tag입니다. (원문이나 번역이 같습니다)");
  if (row.n >= MAX_DESCRIPTIVE) return fail(`Descriptive Tags는 최대 ${MAX_DESCRIPTIVE}개입니다.`);
  await sql.transaction([
    sql`delete from descriptive_tag_exclusions where reference_id = ${id} and normalized = any(${keys}::text[])`,
    sql`insert into descriptive_tags (reference_id, phrase, normalized, lang, translation, created_by)
        values (${id}, ${c.phrase}, ${c.normalized}, ${isKorean(c.phrase) ? "ko" : "en"}, ${tr.value}, 'user')`,
  ]);
  await touch(id);
  return done(`“${c.phrase}”를 붙였습니다.`);
}

/** 이미 있는 Descriptive Tag의 번역만 고친다. 태그는 하나 그대로이고, 번역은 그 태그의 다른 언어 표기다 */
export async function setDescriptiveTranslation(id: number, normalized: string, raw: string): Promise<EditResult> {
  const sql = sqlOrThrow();
  const [cur] = await sql`select phrase from descriptive_tags where reference_id = ${id} and normalized = ${normalized}`;
  if (!cur) return fail("Descriptive Tag를 찾지 못했습니다.");
  const tr = cleanTranslation(raw, cur.phrase as string);
  if (!tr.ok) return fail(tr.error);
  // 다른 태그의 원문·번역과 같은 번역은 막는다 (번역이 별도 태그처럼 겹치지 않게)
  if (tr.value) {
    const k = tr.value.toLowerCase();
    const [dup] = await sql`select 1 from descriptive_tags where reference_id = ${id} and normalized <> ${normalized}
      and (normalized = ${k} or lower(translation) = ${k}) limit 1`;
    if (dup) return fail("다른 Descriptive Tag와 같은 말입니다.");
  }
  await sql`update descriptive_tags set translation = ${tr.value} where reference_id = ${id} and normalized = ${normalized}`;
  await touch(id);
  return done(tr.value ? `번역을 “${tr.value}”(으)로 저장했습니다.` : "번역을 지웠습니다.");
}

export async function removeDescriptive(id: number, normalized: string): Promise<EditResult> {
  const sql = sqlOrThrow();
  // 지운 태그는 원문과 번역 모두 기억해, 재분석이 같은 뜻을 다른 언어로 다시 붙이지 않게 한다
  const [cur] = await sql`select translation from descriptive_tags where reference_id = ${id} and normalized = ${normalized}`;
  const keys = [normalized, ((cur?.translation as string | null) ?? "").toLowerCase()].filter(Boolean);
  await sql.transaction([
    sql`delete from descriptive_tags where reference_id = ${id} and normalized = ${normalized}`,
    ...keys.map((k) => sql`insert into descriptive_tag_exclusions (reference_id, normalized) values (${id}, ${k}) on conflict do nothing`),
  ]);
  await touch(id);
  return done("Descriptive Tag를 뺐습니다.");
}

export async function setReviewed(id: number, reviewed: boolean): Promise<EditResult> {
  await sqlOrThrow()`update reference_items set review_status = ${reviewed ? "reviewed" : "unreviewed"}, updated_at = now() where id = ${id}`;
  // 분류가 불확실했던 자료를 사용자가 확인했으면 Needs Review도 풀린다
  if (reviewed) await resolveClassificationReview(id);
  return done(reviewed ? "검토 완료로 표시했습니다." : "검토 완료 표시를 뺐습니다.");
}

/**
 * Analyze Now(대기 자료를 맨 앞으로) / 재분석(이미 분석한 자료를 다시). 둘 다 사용량 한도 안에서만 돈다 (D-073).
 * 재분석은 입력이 같아도 다시 부르고(force), 사용자 수정은 그대로 둔다.
 */
export async function requestAnalysis(id: number): Promise<EditResult> {
  const sql = sqlOrThrow();
  const [ref] = await sql`select analysis_status, image_url, title, description from reference_items where id = ${id}`;
  if (!ref) return fail("레퍼런스를 찾을 수 없습니다.");
  if (!ref.image_url && !ref.title && !ref.description) return fail("이미지도 제목·설명도 없어 분석할 정보가 없습니다.");
  const waiting = await sql`select id from analysis_jobs where reference_id = ${id} and status in ('queued', 'running')`;
  const rerun = ref.analysis_status !== "pending";
  if (waiting.length) {
    await sql`update analysis_jobs set priority = true, force = force or ${rerun} where reference_id = ${id} and status = 'queued'`;
  } else {
    await sql`insert into analysis_jobs (reference_id, scope, taxonomy_version, priority, force)
              values (${id}, ${ref.image_url ? "image_metadata" : "metadata_only"}, ${TAXONOMY.version}, true, ${rerun})
              on conflict (reference_id) where status in ('queued', 'running')
              do update set priority = true, force = analysis_jobs.force or excluded.force`;
  }
  // 재분석 중에도 이전 태그는 그대로 보이고, 끝나면 새 결과로 바뀐다 (사용자 수정은 유지)
  await sql`update reference_items set analysis_status = 'pending', updated_at = now() where id = ${id}`;
  return done(rerun ? "재분석을 시작했습니다. 직접 고친 유형·태그·메모는 그대로 남습니다." : "가장 먼저 분석하도록 줄 맨 앞에 세웠습니다.");
}

export async function deleteReference(id: number): Promise<boolean> {
  const rows = await sqlOrThrow()`delete from reference_items where id = ${id} returning id`;
  return rows.length > 0;
}
