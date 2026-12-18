import "server-only";
import { createHash, timingSafeEqual } from "node:crypto";

// 입력한 비밀번호를 ADMIN_PASSWORD와 같은 시간에 비교한다. 길이 차이로 정보가 새지 않도록 해시 후 비교한다.
export function checkAdminPassword(input: string): boolean {
  const expected = process.env.ADMIN_PASSWORD;
  if (!expected) throw new Error("ADMIN_PASSWORD 환경 변수가 없습니다.");
  const a = createHash("sha256").update(input).digest();
  const b = createHash("sha256").update(expected).digest();
  return timingSafeEqual(a, b);
}
