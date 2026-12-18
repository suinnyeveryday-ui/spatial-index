import Image from "next/image";
import Link from "next/link";

// 시안의 상단 바: 왼쪽 로고, 오른쪽 작은 대문자 메뉴. 메뉴는 기능이 생길 때 추가한다.
export function SiteHeader() {
  return (
    <header className="relative z-10 flex items-center justify-between px-6 py-5 sm:px-10">
      <Link href="/" className="flex items-center gap-3" aria-label="Spatial Index 처음 화면">
        <Image src="/brand/logo.svg" alt="AE/static" width={120} height={28} priority />
        <span className="caption hidden text-foreground sm:inline">Spatial Index</span>
      </Link>
    </header>
  );
}
