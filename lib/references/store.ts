import "server-only";
import { TAXONOMY } from "@/lib/taxonomy";
import { getSql } from "@/lib/db";
import type { PageInspection } from "@/lib/collect/inspect-page";
import { likeEscape, parseKeywords } from "@/lib/search/keywords";
import { parseFilters, type FilterGroup, type LibraryFilters } from "./filters";

// 레퍼런스 읽고 쓰기. 화면과 Server Action은 이 함수들만 통해 데이터베이스를 쓴다.

export type ReferenceCard = {
  id: number;
  title: string | null;
  pageUrl: string;
  imageUrl: string | null;
  imageWidth: number | null;
  imageHeight: number | null;
  sourcePlatform: string | null;
  sourceCount: number;
  collectStatus: "complete" | "partial" | "link_only";
  collectNote: string | null;
  analysisStatus: "pending" | "indexed" | "metadata_only" | "not_analyzed" | "needs_review";
  reviewStatus: "unreviewed" | "reviewed";
  primaryType: string | null;
  needsReviewReason: string | null;
  /** 카드에 보여 줄 태그 ID 몇 개 (Visual → Metadata → 해석 순). 이름은 표시 방식에 맞춰 화면에서 고른다 */
  tagIds: string[];
  creditNames: string[];
  createdAt: string;
};

function sqlOrThrow() {
  const sql = getSql();
  if (!sql) throw new Error("DATABASE_URL 환경 변수가 없습니다.");
  return sql;
}

type Row = Record<string, unknown>;
const numOrNull = (v: unknown) => (v === null || v === undefined ? null : Number(v));
const toCard = (r: Row): ReferenceCard => ({
  id: Number(r.id),
  title: (r.title as string) ?? null,
  pageUrl: r.page_url as string,
  imageUrl: (r.image_url as string) ?? null,
  imageWidth: numOrNull(r.image_width),
  imageHeight: numOrNull(r.image_height),
  sourcePlatform: (r.source_platform as string) ?? null,
  sourceCount: Number(r.source_count ?? 0),
  collectStatus: r.collect_status as ReferenceCard["collectStatus"],
  collectNote: (r.collect_note as string) ?? null,
  analysisStatus: r.analysis_status as ReferenceCard["analysisStatus"],
  reviewStatus: r.review_status as ReferenceCard["reviewStatus"],
  primaryType: (r.primary_type as string) ?? null,
  needsReviewReason: (r.needs_review_reason as string) ?? null,
  tagIds: (r.tag_ids as string[]) ?? [],
  creditNames: (r.credit_names as string[]) ?? [],
  createdAt: new Date(r.created_at as string).toISOString(),
});

/**
 * 필터에 맞는 레퍼런스 목록. 묶음 안은 OR, 묶음끼리는 AND (lib/references/filters.ts).
 * 유형은 대표 유형과 보조 유형을 모두 본다. "none"은 아직 유형이 없는(분석 전) 레퍼런스.
 */
const axisOfTag = new Map(TAXONOMY.tags.map((t) => [t.id, t.axisId]));
function groupTagsByAxis(ids: string[]): string[][] {
  const m = new Map<string, string[]>();
  for (const id of ids) {
    const axis = axisOfTag.get(id) ?? id;
    m.set(axis, [...(m.get(axis) ?? []), id]);
  }
  return [...m.values()];
}

export async function listReferences(f: LibraryFilters = parseFilters({}), limit = 300): Promise<ReferenceCard[]> {
  const types = f.type.filter((t) => t !== "none");
  const wantNone = f.type.includes("none");
  const tagGroups = groupTagsByAxis(f.tag);
  // 키워드: 말마다 (연결된 태그가 붙었거나) 또는 (글에 그 말이 있으면) 맞는다. 말끼리는 AND
  const terms = parseKeywords(f.q);
  const termTexts = terms.map((t) => likeEscape(t.text));
  const termTags = terms.map((t) => t.tagIds.join("|"));
  const rows = await sqlOrThrow()`
    select r.id, r.title, r.page_url, r.image_url, r.image_width, r.image_height, r.source_platform,
           r.collect_status, r.collect_note, r.analysis_status, r.review_status, r.primary_type, r.created_at,
           r.needs_review_reason,
           (select count(*) from reference_sources s where s.reference_id = r.id) as source_count,
           array(select t.id from reference_tags rt join tags t on t.id = rt.tag_id where rt.reference_id = r.id
                 order by case rt.evidence when 'visual' then 0 when 'metadata' then 1 else 2 end, t.sort limit 4) as tag_ids,
           array(select ce.name from reference_credits rc join credit_entities ce on ce.id = rc.entity_id
                 where rc.reference_id = r.id order by ce.name limit 2) as credit_names
    from reference_items r
    -- 키워드를 찾을 글: 원래 언어 그대로의 제목·출처·메모·저장 이유 + Credits(다른 표기 포함) + Descriptive(원문·번역) + 태그 이름(영어·한국어·검색어)
    left join lateral (
      select case when ${terms.length} = 0 then '' else lower(concat_ws(' ',
        r.title, r.description, r.page_url, r.source_platform, r.uploader, r.original_author, r.license, r.user_memo, r.save_reason,
        (select string_agg(ce.name || ' ' || array_to_string(ce.aliases, ' '), ' ')
           from reference_credits rc join credit_entities ce on ce.id = rc.entity_id where rc.reference_id = r.id),
        (select string_agg(dt.phrase || ' ' || coalesce(dt.translation, ''), ' ') from descriptive_tags dt where dt.reference_id = r.id),
        (select string_agg(t.name || ' ' || coalesce(t.label_ko, '') || ' ' ||
                  coalesce((select string_agg(ts.term, ' ') from tag_synonyms ts where ts.tag_id = t.id), ''), ' ')
           from reference_tags rt join tags t on t.id = rt.tag_id where rt.reference_id = r.id)
      )) end as doc
    ) d on true
    where (${f.type.length} = 0
           or (${wantNone} and r.primary_type is null)
           or r.primary_type = any(${types}::text[])
           or exists (select 1 from reference_secondary_types st where st.reference_id = r.id and st.ref_type = any(${types}::text[])))
      and (${f.collect.length} = 0 or r.collect_status = any(${f.collect}::text[]))
      and (${f.analysis.length} = 0 or r.analysis_status = any(${f.analysis}::text[]))
      and (${f.review.length} = 0 or r.review_status = any(${f.review}::text[]))
      -- 태그: 축마다 하나 이상 맞아야 한다(축 안 OR, 축끼리 AND). 하위 태그(ID가 "상위.")도 상위 태그로 찾는다
      and not exists (
        select 1 from unnest(${tagGroups.map((g) => g.join("|"))}::text[]) as grp(ids)
        where not exists (
          select 1 from reference_tags rt, unnest(string_to_array(grp.ids, '|')) as want(id)
          where rt.reference_id = r.id and (rt.tag_id = want.id or rt.tag_id like want.id || '.%')))
      and not exists (
        select 1 from unnest(${f.desc}::text[]) as d(n)
        where not exists (select 1 from descriptive_tags dt where dt.reference_id = r.id and dt.normalized = d.n))
      -- Credits: 고른 대상 중 하나라도 (OR), 다른 조건과는 AND
      and (${f.credit.length} = 0 or exists (
        select 1 from reference_credits rc where rc.reference_id = r.id and rc.entity_id = any(${f.credit}::bigint[])))
      and not exists (
        select 1 from unnest(${termTexts}::text[], ${termTags}::text[]) as k(txt, ids)
        where not (
          (k.ids <> '' and exists (
            select 1 from reference_tags rt, unnest(string_to_array(k.ids, '|')) as want(id)
            where rt.reference_id = r.id and (rt.tag_id = want.id or rt.tag_id like want.id || '.%')))
          or d.doc like '%' || k.txt || '%' escape '\\'))
    order by
      case when ${f.sort} = 'oldest' then r.created_at end asc,
      case when ${f.sort} = 'oldest' then r.id end asc,
      r.created_at desc, r.id desc
    limit ${limit}`;
  return rows.map(toCard);
}

export type FilterCounts = { total: number } & Record<FilterGroup, Record<string, number>>;

/** 필터 칸에 보여 줄 값별 개수 (전체 라이브러리 기준) */
export async function countByFilter(): Promise<FilterCounts> {
  const sql = sqlOrThrow();
  const [rows, secondary] = await Promise.all([
    sql`select coalesce(primary_type, 'none') as type, collect_status, analysis_status, review_status, count(*)::int as n
        from reference_items group by 1, 2, 3, 4`,
    sql`select st.ref_type as type, count(*)::int as n from reference_secondary_types st
        join reference_items r on r.id = st.reference_id
        where r.primary_type is distinct from st.ref_type group by 1`,
  ]);
  const out: FilterCounts = { total: 0, type: {}, collect: {}, analysis: {}, review: {} };
  const add = (g: FilterGroup, k: string, n: number) => (out[g][k] = (out[g][k] ?? 0) + n);
  for (const r of rows) {
    const n = r.n as number;
    out.total += n;
    add("type", r.type as string, n);
    add("collect", r.collect_status as string, n);
    add("analysis", r.analysis_status as string, n);
    add("review", r.review_status as string, n);
  }
  for (const r of secondary) add("type", r.type as string, r.n as number);
  return out;
}

/** 태그 필터 칸의 개수: 태그마다 붙은 레퍼런스 수. 상위 태그는 하위 태그가 붙은 것도 센다 */
const parentOf = new Map(TAXONOMY.tags.map((t) => [t.id, t.parentId]));
export async function tagFacets(): Promise<Record<string, number>> {
  const rows = await sqlOrThrow()`select reference_id, tag_id from reference_tags`;
  const sets = new Map<string, Set<number>>();
  for (const r of rows) {
    let id: string | null | undefined = r.tag_id as string;
    while (id) {
      if (!sets.has(id)) sets.set(id, new Set());
      sets.get(id)!.add(Number(r.reference_id));
      id = parentOf.get(id);
    }
  }
  return Object.fromEntries([...sets].map(([k, v]) => [k, v.size]));
}

export type CreditFacet = { id: number; name: string; kind: string; count: number };

/** Credits 필터 칸: 라이브러리에 실제로 있는 대상과 레퍼런스 수 */
export async function creditFacets(): Promise<CreditFacet[]> {
  const rows = await sqlOrThrow()`
    select ce.id, ce.name, ce.kind, count(distinct rc.reference_id)::int as n
    from credit_entities ce join reference_credits rc on rc.entity_id = ce.id
    group by ce.id, ce.name, ce.kind order by n desc, ce.name limit 60`;
  return rows.map((r) => ({ id: Number(r.id), name: r.name as string, kind: r.kind as string, count: r.n as number }));
}

// ── 링크 저장 ────────────────────────────────────────────

/** 링크로 저장하고 번호를 돌려준다. 같은 페이지가 이미 링크로 있으면 그 번호를 돌려준다. */
export async function insertLinkOnly(p: PageInspection): Promise<{ id: number; created: boolean }> {
  const sql = sqlOrThrow();
  const m = p.metadata;
  const rows = await sql`
    insert into reference_items
      (title, description, source_platform, page_url, uploader, collect_status, collect_note, analysis_status)
    values (${m.title}, ${m.description}, ${p.sourcePlatform}, ${p.pageUrl}, ${m.author},
            'link_only', ${p.collectNote}, 'pending')
    on conflict (page_url) where image_url is null do nothing
    returning id`;
  if (rows[0]) return { id: Number(rows[0].id), created: true };
  const [existing] = await sql`select id from reference_items where page_url = ${p.pageUrl} and image_url is null limit 1`;
  if (!existing) throw new Error("저장한 레퍼런스를 찾지 못했습니다.");
  return { id: Number(existing.id), created: false };
}

// ── 이미지 저장과 중복 ───────────────────────────────────

export type ExistingRef = { id: number; pageUrl: string };

export async function findByImage(by: { url?: string; hash?: string }): Promise<ExistingRef | null> {
  const sql = sqlOrThrow();
  const rows = by.url
    ? await sql`select id, page_url from reference_items where image_url = ${by.url} limit 1`
    : await sql`select id, page_url from reference_items where image_hash = ${by.hash ?? ""} limit 1`;
  return rows[0] ? { id: Number(rows[0].id), pageUrl: rows[0].page_url as string } : null;
}

/**
 * 같은 이미지가 다른 페이지에서 발견되면 추가 출처로 연결한다. (PRD Must 1)
 * 같은 페이지이거나 이미 연결된 출처면 아무것도 하지 않고 false.
 */
export async function attachSource(ref: ExistingRef, p: PageInspection, imageUrl: string): Promise<boolean> {
  if (ref.pageUrl === p.pageUrl) return false;
  const rows = await sqlOrThrow()`
    insert into reference_sources (reference_id, source_platform, page_url, image_url, uploader)
    values (${ref.id}, ${p.sourcePlatform}, ${p.pageUrl}, ${imageUrl}, ${p.metadata.author})
    on conflict (reference_id, page_url) do nothing
    returning id`;
  return rows.length > 0;
}

export type NewImageRef = {
  imageUrl: string;
  hash: string;
  width: number | null;
  height: number | null;
};

/** 이미지 레퍼런스를 만든다. 같은 이미지 주소나 해시가 동시에 들어오면 null(이미 있음)을 돌려준다. */
export async function insertImageReference(p: PageInspection, img: NewImageRef): Promise<number | null> {
  const m = p.metadata;
  // 이미지와 제목을 모두 얻으면 Complete, 이미지는 있지만 제목을 못 얻으면 Partial (D-031)
  const status = m.title ? "complete" : "partial";
  const rows = await sqlOrThrow()`
    insert into reference_items
      (title, description, source_platform, page_url, image_url, uploader, image_access, image_hash,
       image_width, image_height, collect_status, collect_note, analysis_status)
    values (${m.title}, ${m.description}, ${p.sourcePlatform}, ${p.pageUrl}, ${img.imageUrl}, ${m.author}, 'ok', ${img.hash},
            ${img.width}, ${img.height}, ${status}, ${status === "partial" ? "페이지 제목을 찾지 못했습니다." : null}, 'pending')
    on conflict do nothing
    returning id`;
  return rows[0] ? Number(rows[0].id) : null;
}

// ── 이미지 선택 중 임시 보관 ─────────────────────────────

export async function saveDraft(p: PageInspection): Promise<string> {
  const sql = sqlOrThrow();
  await sql`delete from collect_drafts where created_at < now() - interval '1 day'`;
  const [row] = await sql`insert into collect_drafts (data) values (${JSON.stringify(p)}) returning id`;
  return row.id as string;
}

export async function takeDraft(id: string): Promise<PageInspection | null> {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
  const [row] = await sqlOrThrow()`delete from collect_drafts where id = ${id} returning data`;
  return row ? (row.data as PageInspection) : null;
}

/** 서비스 전체 수집 요청을 1분에 30번까지로 제한한다. 넘으면 false. */
export async function takeCollectSlot(perMinute = 30): Promise<boolean> {
  const sql = sqlOrThrow();
  const [row] = await sql`select count(*)::int as n from collect_requests where at > now() - interval '1 minute'`;
  if ((row.n as number) >= perMinute) return false;
  await sql`insert into collect_requests default values`;
  await sql`delete from collect_requests where at < now() - interval '1 day'`;
  return true;
}
