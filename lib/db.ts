import "server-only";
import { neon } from "@neondatabase/serverless";

// Neon PostgreSQL 연결. 접속 정보는 서버 환경 변수(DATABASE_URL)에서만 읽는다.
export function getSql() {
  const url = process.env.DATABASE_URL;
  if (!url) return null;
  return neon(url);
}

export type DbStatus =
  | { ok: true }
  | { ok: false; reason: "missing-env" | "query-failed" };

// 데이터베이스에 실제로 질의가 되는지 확인한다. 오류 내용(접속 정보 포함 가능)은 화면에 내보내지 않는다.
export async function checkDb(): Promise<DbStatus> {
  const sql = getSql();
  if (!sql) return { ok: false, reason: "missing-env" };
  try {
    await sql`select 1`;
    return { ok: true };
  } catch {
    return { ok: false, reason: "query-failed" };
  }
}
