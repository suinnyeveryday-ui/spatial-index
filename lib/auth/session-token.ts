// 로그인 세션 토큰: "버전.만료시각.서명" 형태. 서명은 SESSION_SECRET으로 만든 HMAC-SHA256이다.
// 관리자가 한 명이라 토큰에는 만료 시각만 담는다. (PRD 7번: 로그인 7일 유지)
// 이 파일은 Proxy와 서버 코드, 테스트에서 함께 쓰므로 Next.js 전용 기능에 기대지 않는다.

export const SESSION_COOKIE = "si_session";
export const SESSION_MAX_AGE_SECONDS = 7 * 24 * 60 * 60;
const VERSION = "v1";
const encoder = new TextEncoder();

async function hmac(secret: string, message: string): Promise<string> {
  const key = await crypto.subtle.importKey(
    "raw",
    encoder.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const sig = await crypto.subtle.sign("HMAC", key, encoder.encode(message));
  return Buffer.from(sig).toString("base64url");
}

// 두 문자열을 길이와 상관없이 같은 시간에 비교한다. (서명 추측 공격 방지)
function safeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

function assertSecret(secret: string | undefined): asserts secret is string {
  if (!secret || secret.length < 32) {
    throw new Error("SESSION_SECRET 환경 변수가 없거나 32자보다 짧습니다.");
  }
}

export async function createSessionToken(
  secret: string | undefined,
  nowMs: number = Date.now(),
): Promise<{ token: string; expiresAt: Date }> {
  assertSecret(secret);
  const exp = Math.floor(nowMs / 1000) + SESSION_MAX_AGE_SECONDS;
  const payload = `${VERSION}.${exp}`;
  return { token: `${payload}.${await hmac(secret, payload)}`, expiresAt: new Date(exp * 1000) };
}

export async function verifySessionToken(
  token: string | undefined,
  secret: string | undefined,
  nowMs: number = Date.now(),
): Promise<boolean> {
  if (!token || !secret || secret.length < 32) return false;
  const parts = token.split(".");
  if (parts.length !== 3 || parts[0] !== VERSION) return false;
  const exp = Number(parts[1]);
  if (!Number.isInteger(exp) || exp * 1000 <= nowMs) return false;
  const expected = await hmac(secret, `${parts[0]}.${parts[1]}`);
  return safeEqual(parts[2], expected);
}
