import "server-only";
import { io } from "next/cache";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import {
  createSessionToken,
  SESSION_COOKIE,
  SESSION_MAX_AGE_SECONDS,
  verifySessionToken,
} from "./session-token";

// 서버 쪽 세션 도우미. Proxy가 먼저 막지만, 데이터를 다루는 화면과 Server Action은 여기서 한 번 더 확인한다.

export async function isLoggedIn(): Promise<boolean> {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  // 만료 확인에 현재 시각을 쓰므로, 미리 그려 두는 화면(정적 틀)이 아니라 요청 때 계산하게 한다.
  await io();
  return verifySessionToken(token, process.env.SESSION_SECRET, Date.now());
}

// 로그인하지 않았으면 로그인 화면으로 보낸다.
export async function requireSession(): Promise<void> {
  if (!(await isLoggedIn())) redirect("/login");
}

export async function startSession(): Promise<void> {
  const { token } = await createSessionToken(process.env.SESSION_SECRET);
  (await cookies()).set(SESSION_COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: SESSION_MAX_AGE_SECONDS,
  });
}

export async function endSession(): Promise<void> {
  (await cookies()).delete(SESSION_COOKIE);
}
