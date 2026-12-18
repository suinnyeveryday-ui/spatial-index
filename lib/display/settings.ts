import "server-only";
import { cache } from "react";
import { getSql } from "@/lib/db";
import { asTagDisplay, type TagDisplay } from "./labels";

// 태그 표시 방식 읽고 쓰기. 한 화면을 그리는 동안은 한 번만 읽는다(cache).
export const getTagDisplay = cache(async (): Promise<TagDisplay> => {
  const sql = getSql();
  if (!sql) return asTagDisplay(null);
  const [row] = await sql`select tag_display from settings where id = 1`;
  return asTagDisplay(row?.tag_display);
});

export async function saveTagDisplay(mode: TagDisplay): Promise<void> {
  const sql = getSql();
  if (!sql) throw new Error("DATABASE_URL 환경 변수가 없습니다.");
  await sql`update settings set tag_display = ${mode}, updated_at = now() where id = 1`;
}
