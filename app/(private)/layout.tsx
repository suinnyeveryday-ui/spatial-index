import { Suspense } from "react";
import Image from "next/image";
import Link from "next/link";
import { requireSession } from "@/lib/auth/session";
import { logout } from "./actions";

// 로그인한 사람만 보는 화면의 공통 틀. 시안의 상단 바(왼쪽 로고, 오른쪽 작은 대문자 메뉴)를 따른다.
export default function PrivateLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col">
      <header className="flex items-center justify-between border-b border-line px-6 py-5 sm:px-10">
        <Link href="/library" className="flex items-center gap-3" aria-label="라이브러리로 이동">
          <Image src="/brand/logo.svg" alt="AE/static" width={120} height={28} priority />
          <span className="caption hidden text-foreground sm:inline">Spatial Index</span>
        </Link>
        <nav className="flex items-center gap-8">
          <Link href="/library" className="caption text-foreground hover:opacity-60">
            Library
          </Link>
          <form action={logout}>
            <button type="submit" className="caption hover:text-foreground">
              Log out
            </button>
          </form>
        </nav>
      </header>
      <Suspense fallback={<p className="caption px-6 py-10 sm:px-10">Loading</p>}>
        <SessionGate>{children}</SessionGate>
      </Suspense>
    </div>
  );
}

// Proxy가 먼저 막지만, 화면을 그리기 전에 서버에서 한 번 더 로그인 여부를 확인한다.
async function SessionGate({ children }: { children: React.ReactNode }) {
  await requireSession();
  return children;
}
