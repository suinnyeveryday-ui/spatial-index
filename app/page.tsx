import { Suspense } from "react";
import { connection } from "next/server";
import { checkDb } from "@/lib/db";

// 첫 화면: 앱 이름과 데이터베이스 연결 상태를 보여준다. (PLAN 1번)
export default function Home() {
  return (
    <main className="flex flex-1 flex-col items-center justify-center gap-6 p-8">
      <div className="text-center">
        <h1 className="text-4xl font-semibold tracking-tight">Spatial Index</h1>
        <p className="mt-2 text-zinc-500">Collect spaces. Decode aesthetics.</p>
      </div>
      <Suspense fallback={<StatusBadge tone="neutral" text="데이터베이스 확인 중…" />}>
        <DbStatusBadge />
      </Suspense>
    </main>
  );
}

async function DbStatusBadge() {
  // 요청이 올 때마다 연결 상태를 새로 확인한다.
  await connection();
  const status = await checkDb();
  if (status.ok) return <StatusBadge tone="ok" text="데이터베이스 연결됨" />;
  const text =
    status.reason === "missing-env"
      ? "데이터베이스 연결 안 됨: DATABASE_URL 환경 변수가 없습니다"
      : "데이터베이스 연결 안 됨: 접속에 실패했습니다";
  return <StatusBadge tone="error" text={text} />;
}

function StatusBadge({ tone, text }: { tone: "ok" | "error" | "neutral"; text: string }) {
  const color = {
    ok: "bg-emerald-50 text-emerald-700 ring-emerald-200",
    error: "bg-red-50 text-red-700 ring-red-200",
    neutral: "bg-zinc-50 text-zinc-600 ring-zinc-200",
  }[tone];
  return <p className={`rounded-full px-4 py-1.5 text-sm ring-1 ${color}`}>{text}</p>;
}
