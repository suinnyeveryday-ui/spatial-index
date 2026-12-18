import { Suspense } from "react";
import Image from "next/image";
import Link from "next/link";
import { Sheet } from "@/app/components/sheet";
import { requireSession } from "@/lib/auth/session";
import { logout } from "./actions";

// 로그인한 사람만 보는 화면의 공통 틀. 로그인 화면과 같은 인덱스 수첩 종이 위에 상단 바를 둔다.
export default function PrivateLayout({ children }: { children: React.ReactNode }) {
  return (
    <Sheet left={["Spatial Index", "AE/static"]}>
      <header className="flex items-center justify-between border-b border-line px-6 py-5 sm:px-10">
        <Link href="/library" className="flex items-center gap-3" aria-label="라이브러리로 이동">
          <Image src="/brand/logo.svg" alt="AE/static" width={96} height={22} priority />
          <span className="note hidden sm:inline">Spatial Index</span>
        </Link>
        <nav className="flex items-center gap-8 font-serif text-[15px] italic">
          <Link href="/library" className="hover:opacity-60">
            Library
          </Link>
          <Link href="/tags" className="hover:opacity-60">
            Tags
          </Link>
          <Link href="/settings" className="hover:opacity-60">
            Settings
          </Link>
          <form action={logout}>
            <button type="submit" className="text-muted hover:text-foreground">
              Log out
            </button>
          </form>
        </nav>
      </header>
      <Suspense fallback={<p className="note px-6 py-10 sm:px-10">Loading…</p>}>
        <SessionGate>{children}</SessionGate>
      </Suspense>
    </Sheet>
  );
}

// Proxy가 먼저 막지만, 화면을 그리기 전에 서버에서 한 번 더 로그인 여부를 확인한다.
async function SessionGate({ children }: { children: React.ReactNode }) {
  await requireSession();
  return children;
}
