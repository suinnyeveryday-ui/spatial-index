// db/migrations 폴더의 SQL 파일을 이름 순서대로 한 번씩만 적용한다.
// 실행: npm run db:migrate  (접속 정보는 .env의 DATABASE_URL에서 읽는다)
import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import { neon } from "@neondatabase/serverless";

const url = process.env.DATABASE_URL;
if (!url) {
  console.error("DATABASE_URL 환경 변수가 없습니다. .env를 확인하세요.");
  process.exit(1);
}
const sql = neon(url);
const dir = path.join(import.meta.dirname, "..", "db", "migrations");

await sql`create table if not exists schema_migrations (
  name text primary key,
  applied_at timestamptz not null default now()
)`;

const applied = new Set((await sql`select name from schema_migrations`).map((r) => r.name));
const files = (await readdir(dir)).filter((f) => f.endsWith(".sql")).sort();

for (const file of files) {
  if (applied.has(file)) {
    console.log(`건너뜀  ${file} (이미 적용됨)`);
    continue;
  }
  const text = await readFile(path.join(dir, file), "utf8");
  // HTTP 드라이버는 한 번에 한 문장만 실행하므로 세미콜론으로 나눈다. (마이그레이션 파일에는 함수 정의를 넣지 않는다)
  const statements = text
    .split(/;\s*(?:\n|$)/)
    .map((s) => s.replace(/^\s*--.*$/gm, "").trim())
    .filter(Boolean);
  await sql.transaction([
    ...statements.map((s) => sql.query(s)),
    sql`insert into schema_migrations (name) values (${file})`,
  ]);
  console.log(`적용함  ${file} (${statements.length}개 문장)`);
}
console.log("마이그레이션 완료");
