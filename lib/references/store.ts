import "server-only";
import { getSql } from "@/lib/db";
import type { LinkDraft } from "@/lib/collect/collect-link";

// 레퍼런스 읽고 쓰기. 화면과 Server Action은 이 함수들만 통해 데이터베이스를 쓴다.

export type ReferenceCard = {
  id: number;
  title: string | null;
  pageUrl: string;
  imageUrl: string | null;
  sourcePlatform: string | null;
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
const toCard = (r: Row): ReferenceCard => ({
  id: Number(r.id),
  title: (r.title as string) ?? null,
  pageUrl: r.page_url as string,
  imageUrl: (r.image_url as string) ?? null,
  sourcePlatform: (r.source_platform as string) ?? null,
  collectStatus: r.collect_status as ReferenceCard["collectStatus"],
  collectNote: (r.collect_note as string) ?? null,
  analysisStatus: r.analysis_status as ReferenceCard["analysisStatus"],
  reviewStatus: r.review_status as ReferenceCard["reviewStatus"],
  primaryType: (r.primary_type as string) ?? null,
  createdAt: new Date(r.created_at as string).toISOString(),
});

export async function listReferences(limit = 200): Promise<ReferenceCard[]> {
  const rows = await sqlOrThrow()`
    select id, title, page_url, image_url, source_platform, collect_status, collect_note,
           analysis_status, review_status, primary_type, created_at
    from reference_items order by created_at desc, id desc limit ${limit}`;
  return rows.map(toCard);
}

export async function countReferences(): Promise<number> {
  const [row] = await sqlOrThrow()`select count(*)::int as n from reference_items`;
  return row.n as number;
}

/** 이미지 없이 저장한 같은 페이지가 있으면 그 번호를 돌려준다. */
export async function findLinkOnly(pageUrl: string): Promise<number | null> {
  const [row] = await sqlOrThrow()`select id from reference_items where page_url = ${pageUrl} and image_url is null limit 1`;
  return row ? Number(row.id) : null;
}

/** 링크로 저장하고 새 번호를 돌려준다. 같은 페이지가 동시에 들어오면 먼저 저장된 번호를 돌려준다. */
export async function insertLinkOnly(draft: LinkDraft): Promise<{ id: number; created: boolean }> {
  const m = draft.metadata;
  const rows = await sqlOrThrow()`
    insert into reference_items
      (title, description, source_platform, page_url, uploader, collect_status, collect_note, analysis_status)
    values (${m.title}, ${m.description}, ${draft.sourcePlatform}, ${draft.pageUrl}, ${m.author},
            'link_only', ${draft.collectNote}, 'pending')
    on conflict (page_url) where image_url is null do nothing
    returning id`;
  if (rows[0]) return { id: Number(rows[0].id), created: true };
  const existing = await findLinkOnly(draft.pageUrl);
  if (existing === null) throw new Error("저장한 레퍼런스를 찾지 못했습니다.");
  return { id: existing, created: false };
}

/** 서비스 전체 수집 요청을 1분에 30번까지로 제한한다. 넘으면 false. */
export async function takeCollectSlot(perMinute = 30): Promise<boolean> {
  const sql = sqlOrThrow();
  const [row] = await sql`select count(*)::int as n from collect_requests where at > now() - interval '1 minute'`;
  if ((row.n as number) >= perMinute) return false;
  await sql`insert into collect_requests default values`;
  // 오래된 기록은 지운다
  await sql`delete from collect_requests where at < now() - interval '1 day'`;
  return true;
}
