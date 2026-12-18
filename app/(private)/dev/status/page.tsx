import { Suspense } from "react";
import type { Metadata } from "next";
import { checkDb } from "@/lib/db";
import { requireSession } from "@/lib/auth/session";

export const metadata: Metadata = { title: "Status · Spatial Index" };

// 개발 확인용 상태 화면. 로그인한 관리자만 볼 수 있고, 메뉴에는 넣지 않는다.
// 비밀 값은 내용 대신 "있음/없음"만 보여준다.
export default function DevStatusPage() {
  return (
    <main className="px-6 py-12 sm:px-10 lg:px-24">
      <p className="note text-foreground">Developer · Status</p>
      <h1 className="mt-2 font-serif text-4xl font-light">연결 상태</h1>
      <Suspense fallback={<p className="caption mt-10">Checking</p>}>
        <StatusList />
      </Suspense>
    </main>
  );
}

async function StatusList() {
  await requireSession();
  const db = await checkDb();
  const rows: [string, boolean, string][] = [
    ["Database", db.ok, db.ok ? "연결됨" : db.reason === "missing-env" ? "DATABASE_URL 없음" : "접속 실패"],
    ["ADMIN_PASSWORD", Boolean(process.env.ADMIN_PASSWORD), process.env.ADMIN_PASSWORD ? "설정됨" : "없음"],
    ["SESSION_SECRET", Boolean(process.env.SESSION_SECRET), process.env.SESSION_SECRET ? "설정됨" : "없음"],
  ];
  return (
    <dl className="mt-10 max-w-lg divide-y divide-line border-y border-line">
      {rows.map(([name, ok, text]) => (
        <div key={name} className="flex items-center justify-between py-4">
          <dt className="caption text-foreground">{name}</dt>
          <dd className="flex items-center gap-3 text-sm">
            <span className={`size-2 rounded-full ${ok ? "bg-foreground" : "border border-foreground"}`} />
            {text}
          </dd>
        </div>
      ))}
    </dl>
  );
}
