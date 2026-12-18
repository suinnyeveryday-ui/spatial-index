import { NextResponse, type NextRequest } from "next/server";
import { SESSION_COOKIE, verifySessionToken } from "@/lib/auth/session-token";

// 모든 화면과 기능을 로그인으로 잠근다. (PRD 7번 접근 보호, PLAN 2번)
// 쿠키의 서명과 만료만 확인하고 데이터베이스는 조회하지 않는다. 데이터를 다루는 곳에서는 한 번 더 확인한다.
export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const token = request.cookies.get(SESSION_COOKIE)?.value;
  const loggedIn = await verifySessionToken(token, process.env.SESSION_SECRET);

  if (pathname === "/login") {
    // 이미 로그인했으면 로그인 화면 대신 라이브러리로 보낸다.
    return loggedIn ? NextResponse.redirect(new URL("/library", request.url)) : NextResponse.next();
  }
  if (!loggedIn) {
    return NextResponse.redirect(new URL("/login", request.url));
  }
  return NextResponse.next();
}

export const config = {
  // 정적 파일, 이미지 최적화, 로고·배경 같은 브랜드 이미지, 파비콘은 로그인 없이 불러온다.
  matcher: ["/((?!_next/static|_next/image|brand/|favicon.ico).*)"],
};
