import { Suspense } from "react";
import Image from "next/image";
import { connection } from "next/server";
import { checkDb } from "@/lib/db";
import { SiteHeader } from "@/app/components/site-header";

// 첫 화면: 시안의 히어로 영역(흐릿한 흑백 배경, 얇은 십자 표시, 큰 한글 제목)을 따른다.
// 지금은 앱 이름과 데이터베이스 연결 상태만 보여준다. (PLAN 1번)
export default function Home() {
  return (
    <div className="relative flex min-h-screen flex-col overflow-hidden">
      <Image
        src="/brand/bg.jpg"
        alt=""
        fill
        priority
        sizes="100vw"
        className="-z-10 object-cover"
      />
      <SiteHeader />
      <Crosshairs />

      <main className="flex flex-1 flex-col justify-center px-6 sm:px-10 lg:px-24">
        <p className="caption mb-6">Reference archive · AE/static</p>
        <h1 className="text-4xl leading-tight sm:text-6xl">
          <span className="font-light">공간을 모으고,</span>
          <br />
          <span className="font-bold">감각으로 다시 찾다.</span>
        </h1>
        <p className="mt-6 max-w-md text-sm leading-relaxed text-muted">
          URL만 붙여넣으면 레퍼런스가 저장되고, 빛·소재·밀도 같은 디자인 속성으로 다시 찾을 수 있습니다.
        </p>

        <div className="mt-10">
          <Suspense fallback={<Status tone="neutral" text="Database · Checking" />}>
            <DbStatus />
          </Suspense>
        </div>
      </main>

      <footer className="px-6 pb-8 sm:px-10 lg:px-24">
        <p className="caption">Collect spaces. Decode aesthetics.</p>
        <p className="caption mt-1">Spatial design reference index</p>
      </footer>
    </div>
  );
}

async function DbStatus() {
  // 요청이 올 때마다 연결 상태를 새로 확인한다.
  await connection();
  const status = await checkDb();
  if (status.ok) return <Status tone="ok" text="Database · Connected" label="데이터베이스 연결됨" />;
  const label =
    status.reason === "missing-env"
      ? "데이터베이스 연결 안 됨: DATABASE_URL 환경 변수가 없습니다"
      : "데이터베이스 연결 안 됨: 접속에 실패했습니다";
  return <Status tone="error" text="Database · Not connected" label={label} />;
}

// 시안의 검정 사각 버튼과 같은 결의 상태 표시. 색 대신 점의 채움으로 상태를 구분한다.
function Status({
  tone,
  text,
  label,
}: {
  tone: "ok" | "error" | "neutral";
  text: string;
  label?: string;
}) {
  const dot = {
    ok: "bg-white",
    error: "border border-white",
    neutral: "bg-white/50 animate-pulse",
  }[tone];
  return (
    <div className="inline-flex flex-col gap-2">
      <span className="inline-flex items-center gap-3 bg-foreground px-5 py-3 text-white">
        <span className={`size-2 rounded-full ${dot}`} />
        <span className="font-mono text-xs uppercase tracking-[0.18em]">{text}</span>
      </span>
      {label && <span className="text-sm">{label}</span>}
    </div>
  );
}

// 시안 히어로의 얇은 십자 표시와 가는 선
function Crosshairs() {
  const marks = [
    "left-[24%] top-[18%]",
    "left-[76%] top-[18%]",
    "left-[24%] top-[74%]",
    "left-[76%] top-[74%]",
  ];
  return (
    <div aria-hidden className="pointer-events-none absolute inset-0 -z-10 hidden md:block">
      {marks.map((pos) => (
        <span key={pos} className={`absolute ${pos} size-6 -translate-x-1/2 -translate-y-1/2`}>
          <span className="absolute left-1/2 top-0 h-full w-px bg-white/70" />
          <span className="absolute left-0 top-1/2 h-px w-full bg-white/70" />
        </span>
      ))}
      <span className="absolute left-[24%] top-[18%] h-[56%] w-px bg-white/30" />
      <span className="absolute left-[76%] top-[18%] h-[56%] w-px bg-white/30" />
    </div>
  );
}
