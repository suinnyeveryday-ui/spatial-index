import { describe, expect, it } from "vitest";
import { afterFailure, afterSuccess, isLocked, remainingLockMinutes, type LockState } from "./lockout";

const start = new Date("2026-12-18T00:00:00Z");
const minutes = (n: number) => new Date(start.getTime() + n * 60_000);
const fresh: LockState = { failedCount: 0, lockedUntil: null };

function failTimes(n: number, at: Date, from: LockState = fresh): LockState {
  let state = from;
  for (let i = 0; i < n; i++) state = afterFailure(state, at);
  return state;
}

describe("로그인 잠금", () => {
  it("4번 틀려도 잠기지 않는다", () => {
    expect(isLocked(failTimes(4, start), start)).toBe(false);
  });

  it("5번 연속 틀리면 15분 동안 잠긴다", () => {
    const state = failTimes(5, start);
    expect(isLocked(state, minutes(14))).toBe(true);
    expect(remainingLockMinutes(state, start)).toBe(15);
    expect(isLocked(state, minutes(15))).toBe(false);
  });

  it("성공하면 실패 횟수가 초기화된다", () => {
    failTimes(4, start); // 4번 틀린 뒤 성공
    const afterLogin = afterSuccess();
    expect(afterLogin.failedCount).toBe(0);
    // 다시 4번 틀려도 이전 실패와 합쳐지지 않아 잠기지 않는다
    expect(isLocked(failTimes(4, start, afterLogin), start)).toBe(false);
  });

  it("잠금이 풀린 뒤에는 1회부터 다시 센다", () => {
    const locked = failTimes(5, start);
    const afterExpiry = afterFailure(locked, minutes(16));
    expect(afterExpiry).toEqual({ failedCount: 1, lockedUntil: null });
  });
});
