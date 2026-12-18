import "server-only";
import { getSql } from "@/lib/db";
import type { PageInspection } from "@/lib/collect/inspect-page";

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
  createdAt: new Date(r.created_at as string).toISOString(),
});

export async function listReferences(limit = 200): Promise<ReferenceCard[]> {
  const rows = await sqlOrThrow()`
    select r.id, r.title, r.page_url, r.image_url, r.image_width, r.image_height, r.source_platform,
           r.collect_status, r.collect_note, r.analysis_status, r.review_status, r.primary_type, r.created_at,
           (select count(*) from reference_sources s where s.reference_id = r.id) as source_count
    from reference_items r order by r.created_at desc, r.id desc limit ${limit}`;
  return rows.map(toCard);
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
