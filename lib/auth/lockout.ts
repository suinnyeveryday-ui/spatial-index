// 로그인 잠금 규칙 (PRD 7번): 5회 연속 실패하면 15분 동안 로그인을 잠근다.
// 데이터베이스와 상관없는 순수 계산만 두어 테스트하기 쉽게 한다.

export const MAX_FAILED_ATTEMPTS = 5;
export const LOCK_MINUTES = 15;

export type LockState = { failedCount: number; lockedUntil: Date | null };

export function isLocked(state: LockState, now: Date): boolean {
  return state.lockedUntil !== null && state.lockedUntil.getTime() > now.getTime();
}

// 남은 잠금 시간(분, 올림). 잠겨 있지 않으면 0.
export function remainingLockMinutes(state: LockState, now: Date): number {
  if (!isLocked(state, now)) return 0;
  return Math.ceil((state.lockedUntil!.getTime() - now.getTime()) / 60_000);
}

// 비밀번호가 틀렸을 때의 다음 상태. 잠금이 풀린 뒤의 첫 실패는 1회부터 다시 센다.
export function afterFailure(state: LockState, now: Date): LockState {
  const lockExpired = state.lockedUntil !== null && !isLocked(state, now);
  const failedCount = (lockExpired ? 0 : state.failedCount) + 1;
  if (failedCount >= MAX_FAILED_ATTEMPTS) {
    return { failedCount: 0, lockedUntil: new Date(now.getTime() + LOCK_MINUTES * 60_000) };
  }
  return { failedCount, lockedUntil: lockExpired ? null : state.lockedUntil };
}

export function afterSuccess(): LockState {
  return { failedCount: 0, lockedUntil: null };
}
