import "server-only";
import { createHash } from "node:crypto";
import { getSql } from "@/lib/db";
import { readImageInfo } from "@/lib/collect/image-size";
import { safeFetch } from "@/lib/collect/safe-fetch";
import { TAXONOMY } from "@/lib/taxonomy";
import { analysisModel, analysisProvider } from "./model";
import { callModel } from "./providers";
import { mergeAiDescriptive, mergeAiTags } from "@/lib/references/edit-rules";
import { finishCall, reserveCall } from "./usage";
import { PROMPT_VERSION, SYSTEM_PROMPT, userPromptText } from "./prompt";
import { AnalysisSchema } from "./schema";
import { validateAnalysis, type ValidatedAnalysis } from "./validate";

// 레퍼런스 1개를 분석한다. (PLAN 8번)
// AI에는 이미지와 최소 메타데이터(제목·설명·사이트·작성자·주소)만 보낸다. 메모·클라이언트 정보는 보내지 않는다. (D-074)
// 결과는 코드 검사(validate.ts)를 통과한 것만 저장하고, 사용자가 고친 유형·태그는 덮어쓰지 않는다. (D-047)

const MAX_API_IMAGE_BYTES = 5 * 1024 * 1024; // Claude API 이미지 한 장 최대 크기
const API_MEDIA: Record<string, "image/jpeg" | "image/png" | "image/gif" | "image/webp"> = {
  jpeg: "image/jpeg",
  png: "image/png",
  gif: "image/gif",
  webp: "image/webp",
};

export type JobRow = { id: number; reference_id: number | null; attempts: number; force?: boolean };
export type RunOutcome = "succeeded" | "skipped" | "discarded" | "retry" | "failed" | "blocked";

type Ref = {
  id: number;
  title: string | null;
  description: string | null;
  source_platform: string | null;
  page_url: string;
  image_url: string | null;
  image_hash: string | null;
  uploader: string | null;
};

function sqlOrThrow() {
  const sql = getSql();
  if (!sql) throw new Error("DATABASE_URL 환경 변수가 없습니다.");
  return sql;
}

/** Metadata 근거와 Credits 이름이 실제로 있는지 확인할 출처 글 */
const sourceTextOf = (ref: Ref) => [ref.title, ref.description, ref.source_platform, ref.uploader, ref.page_url].filter(Boolean).join("\n");


async function loadImage(url: string): Promise<{ data: string; media: (typeof API_MEDIA)[string]; hash: string } | { error: string }> {
  const r = await safeFetch(new URL(url), { accept: "image/avif,image/webp,image/png,image/jpeg,image/gif;q=0.9" });
  if (!r.ok || r.status >= 400) return { error: "원본 이미지를 받지 못했습니다." };
  const info = readImageInfo(r.body);
  const media = info ? API_MEDIA[info.format] : undefined;
  if (!media) return { error: `AI가 읽을 수 없는 이미지 형식입니다(${info?.format ?? "알 수 없음"}).` };
  if (r.body.length > MAX_API_IMAGE_BYTES) return { error: "이미지가 5MB를 넘어 AI에 보낼 수 없습니다." };
  return { data: r.body.toString("base64"), media, hash: createHash("sha256").update(r.body).digest("hex") };
}

export async function runJob(job: JobRow): Promise<RunOutcome> {
  const sql = sqlOrThrow();
  const finish = (status: string, fields: { error?: string | null } = {}) =>
    sql`update analysis_jobs set status = ${status}, error = ${fields.error ?? null}, finished_at = now() where id = ${job.id}`;

  if (!job.reference_id) {
    await finish("discarded", { error: "레퍼런스가 삭제됨" });
    return "discarded";
  }
  const [ref] = (await sql`select id, title, description, source_platform, page_url, image_url, image_hash, uploader
                           from reference_items where id = ${job.reference_id}`) as Ref[];
  if (!ref) {
    await finish("discarded", { error: "레퍼런스가 삭제됨" });
    return "discarded";
  }

  const meta = {
    title: ref.title,
    description: ref.description,
    siteName: null,
    author: ref.uploader,
    pageUrl: ref.page_url,
    platform: ref.source_platform,
  };
  const hasImage = Boolean(ref.image_url);

  // 이미지도 없고 제목·설명도 없으면 분석에 쓸 정보가 부족하다 → Not Analyzed (AI 호출 없음)
  if (!hasImage && !ref.title && !ref.description) {
    await sql`update reference_items set analysis_status = 'not_analyzed', needs_review_reason = null, updated_at = now()
              where id = ${ref.id} and analysis_status in ('pending', 'needs_review')`;
    await finish("succeeded", { error: "분석할 정보 부족" });
    return "succeeded";
  }

  const provider = analysisProvider();
  if (!provider) return failOrRetry(job, "AI 키가 설정되지 않았습니다.");
  const model = analysisModel(provider);
  const signature = createHash("sha256")
    .update(JSON.stringify({ imageHash: ref.image_hash, meta, taxonomy: TAXONOMY.version, prompt: PROMPT_VERSION, model }))
    .digest("hex");

  // 같은 입력으로 이미 성공한 분석이 있으면 다시 분석하지 않는다 (D-046)
  const [same] = await sql`select id, raw_result from analysis_jobs where reference_id = ${ref.id} and status = 'succeeded'
                           and input_signature = ${signature} and id <> ${job.id} order by id desc limit 1`;
  if (same && !job.force) {
    // 예전 결과의 상태로 되돌린다 (저장해 둔 AI 원본을 같은 규칙으로 다시 검사하면 같은 상태가 나온다)
    const parsed = AnalysisSchema.safeParse(same.raw_result);
    if (parsed.success) {
      const prev = validateAnalysis(parsed.data, { hasImage, sourceText: sourceTextOf(ref) });
      await sql`update reference_items set analysis_status = ${prev.status}, needs_review_reason = ${prev.needsReview}, updated_at = now()
                where id = ${ref.id} and analysis_status = 'pending'`;
    }
    await finish("discarded", { error: "같은 입력으로 이미 분석함" });
    return "skipped";
  }

  let image = null;
  if (hasImage) {
    const img = await loadImage(ref.image_url!);
    if ("error" in img) return failOrRetry(job, img.error);
    image = { data: img.data, media: img.media };
  }

  await sql`update analysis_jobs set model = ${model}, prompt_version = ${PROMPT_VERSION}, input_signature = ${signature},
            image_hash = ${ref.image_hash}, scope = ${hasImage ? "image_metadata" : "metadata_only"},
            input_metadata = ${JSON.stringify(meta)} where id = ${job.id}`;

  // 한도 안에서만 AI를 부른다. 걸리면 줄에 되돌려 두고(시도 횟수도 되돌림) 한도가 풀리면 이어서 한다 (PRD 7번)
  const callId = await reserveCall({ id: job.id, referenceId: ref.id }, provider, model);
  if (callId === null) {
    await sql`update analysis_jobs set status = 'queued', started_at = null, attempts = greatest(attempts - 1, 0),
              error = '사용량 한도에 걸려 대기' where id = ${job.id}`;
    return "blocked";
  }
  const response = await callModel(provider, model, { system: SYSTEM_PROMPT, text: userPromptText(meta, hasImage), image });
  await finishCall(callId, { ok: response.kind === "ok", input: response.usage?.input, output: response.usage?.output, cost: response.usage?.cost });
  if (response.usage) {
    await sql`update analysis_jobs set input_tokens = ${response.usage.input}, output_tokens = ${response.usage.output},
              cost_usd = ${response.usage.cost} where id = ${job.id}`;
  }
  if (response.kind === "error") return failOrRetry(job, response.reason, response.retryable);

  const result = validateAnalysis(response.parsed, { hasImage, sourceText: sourceTextOf(ref) });

  try {
    const saved = await saveResult(ref.id, result, job.id, response.parsed);
    if (!saved) {
      await finish("discarded", { error: "분석 도중 레퍼런스가 삭제됨" });
      return "discarded";
    }
  } catch {
    const [still] = await sql`select 1 from reference_items where id = ${ref.id}`;
    if (!still) {
      await finish("discarded", { error: "분석 도중 레퍼런스가 삭제됨" });
      return "discarded";
    }
    return failOrRetry(job, "분석 결과를 저장하지 못했습니다.");
  }
  return "succeeded";
}

/** 3번까지는 다시 줄을 세우고, 그 뒤에는 Needs Review로 둔다. 레퍼런스 저장 자체는 그대로 둔다 (PRD Must 2) */
async function failOrRetry(job: JobRow, reason: string, retryable = true): Promise<RunOutcome> {
  const sql = sqlOrThrow();
  if (retryable && job.attempts < 3) {
    await sql`update analysis_jobs set status = 'queued', error = ${reason}, started_at = null where id = ${job.id}`;
    return "retry";
  }
  await sql`update analysis_jobs set status = 'failed', error = ${reason}, finished_at = now() where id = ${job.id}`;
  await sql`update reference_items set analysis_status = 'needs_review', needs_review_reason = ${`분석 실패: ${reason}`}, updated_at = now()
            where id = ${job.reference_id}`;
  return "failed";
}

// ── 결과 저장 ───────────────────────────────────────────

const normName = (s: string) => s.normalize("NFKC").toLowerCase().replace(/[\s.,·'’"-]+/g, "");

/** Credits 대상을 이름이나 다른 표기로 찾고, 없으면 만든다. 다른 표기는 한 대상에 모은다 */
async function resolveCreditEntity(name: string, kind: string, aliases: string[]): Promise<number> {
  const sql = sqlOrThrow();
  const keys = [name, ...aliases].map(normName);
  const [found] = await sql`
    select id, aliases from credit_entities
    where regexp_replace(lower(normalize(name, NFKC)), '[\\s.,·''’"-]+', '', 'g') = any(${keys}::text[])
       or exists (select 1 from unnest(aliases) a where regexp_replace(lower(normalize(a, NFKC)), '[\\s.,·''’"-]+', '', 'g') = any(${keys}::text[]))
    order by id limit 1`;
  if (found) {
    const merged = [...new Set([...(found.aliases as string[]), ...aliases])];
    if (merged.length !== (found.aliases as string[]).length) await sql`update credit_entities set aliases = ${merged} where id = ${found.id}`;
    return Number(found.id);
  }
  const [row] = await sql`insert into credit_entities (name, kind, aliases) values (${name}, ${kind}, ${aliases}) returning id`;
  return Number(row.id);
}

async function saveResult(refId: number, r: ValidatedAnalysis, jobId: number, raw: unknown): Promise<boolean> {
  const sql = sqlOrThrow();
  const version = TAXONOMY.version;
  const credits = [];
  for (const c of r.credits) credits.push({ ...c, entityId: await resolveCreditEntity(c.name, c.kind, c.aliases) });

  // 사용자 수정 우선: 사용자 태그·지운 태그를 읽어 AI 결과를 걸러 낸다 (D-047)
  const [userTags, excludedTags, userDesc, excludedDesc] = await Promise.all([
    sql`select tag_id from reference_tags where reference_id = ${refId} and created_by = 'user'`,
    sql`select tag_id from reference_tag_exclusions where reference_id = ${refId}`,
    sql`select normalized, translation from descriptive_tags where reference_id = ${refId} and created_by = 'user'`,
    sql`select normalized from descriptive_tag_exclusions where reference_id = ${refId}`,
  ]);
  const aiTags = mergeAiTags(userTags.map((t) => t.tag_id as string), r.tags, excludedTags.map((t) => t.tag_id as string));
  const userDescKeys = userDesc.flatMap((d) => [d.normalized as string, ((d.translation as string | null) ?? "").toLowerCase()]).filter(Boolean);
  const aiDesc = mergeAiDescriptive(userDescKeys, userDesc.length, r.descriptive, excludedDesc.map((d) => d.normalized as string));

  const queries = [
    sql`update reference_items set
          -- 사용자가 이미 유형을 정했거나 검토를 마친 자료는, 분류 불확실 때문에 다시 Needs Review로 되돌리지 않는다
          analysis_status = case when ${r.status} = 'needs_review' and (primary_type_by = 'user' or review_status = 'reviewed')
                                 then case when image_url is null then 'metadata_only' else 'indexed' end else ${r.status} end,
          needs_review_reason = case when primary_type_by = 'user' or review_status = 'reviewed' then null else ${r.needsReview} end,
          primary_type = case when primary_type_by = 'user' then primary_type else coalesce(${r.primaryType}, primary_type) end,
          updated_at = now()
        where id = ${refId}`,
    sql`delete from reference_secondary_types where reference_id = ${refId}
          and (select primary_type_by from reference_items where id = ${refId}) = 'ai'`,
    ...r.secondaryTypes.map(
      (t) => sql`insert into reference_secondary_types (reference_id, ref_type)
                 select ${refId}, ${t} where (select primary_type_by from reference_items where id = ${refId}) = 'ai'
                 on conflict do nothing`,
    ),
    // AI 태그만 바꾼다. 사용자가 붙인 태그와 같은 태그는 사용자 것이 남는다
    sql`delete from reference_tags where reference_id = ${refId} and created_by = 'ai'`,
    ...aiTags.map(
      (t) => sql`insert into reference_tags (reference_id, tag_id, role, evidence, evidence_quote, created_by, taxonomy_version)
                 values (${refId}, ${t.tagId}, ${t.role}, ${t.evidence}, ${t.quote}, 'ai', ${version})
                 on conflict (reference_id, tag_id) do nothing`,
    ),
    sql`delete from descriptive_tags where reference_id = ${refId} and created_by = 'ai'`,
    ...aiDesc.map(
      (d) => sql`insert into descriptive_tags (reference_id, phrase, normalized, lang, translation, created_by)
                 values (${refId}, ${d.phrase}, ${d.phrase.toLowerCase()}, 'en', ${d.translation}, 'ai')
                 on conflict (reference_id, normalized) do nothing`,
    ),
    ...credits.map(
      (c) => sql`insert into reference_credits (reference_id, entity_id, role, evidence_quote)
                 values (${refId}, ${c.entityId}, ${c.kind}, ${c.quote}) on conflict do nothing`,
    ),
    ...r.sensory.map(
      (s) => sql`insert into sensory_scores (reference_id, dimension_id, score, state, rated_by, model, prompt_version, taxonomy_version)
                 select ${refId}, ${s.dimension}, ${s.score}, ${s.state}, 'ai', m.model, ${PROMPT_VERSION}, ${version}
                 from analysis_jobs m where m.id = ${jobId}
                 on conflict (reference_id, dimension_id) do update
                   set score = excluded.score, state = excluded.state, model = excluded.model,
                       prompt_version = excluded.prompt_version, taxonomy_version = excluded.taxonomy_version
                   where sensory_scores.rated_by <> 'user'`,
    ),
    sql`update analysis_jobs set status = 'succeeded', finished_at = now(), error = null,
          raw_result = ${JSON.stringify(raw)}, violations = ${JSON.stringify(r.violations)}
        where id = ${jobId}`,
  ];

  const [exists] = await sql`select 1 from reference_items where id = ${refId}`;
  if (!exists) return false;
  await sql.transaction(queries);
  return true;
}
