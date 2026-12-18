import "server-only";
import { getSql } from "@/lib/db";
import type { LockState } from "./lockout";

// 로그인 잠금 상태를 데이터베이스(auth_state 표)에 읽고 쓴다. 서버가 여러 대여도 같은 상태를 보게 한다.

function sqlOrThrow() {
  const sql = getSql();
  if (!sql) throw new Error("DATABASE_URL 환경 변수가 없습니다.");
  return sql;
}

export async function readLockState(): Promise<LockState> {
  const rows = await sqlOrThrow()`select failed_count, locked_until from auth_state where id = 1`;
  const row = rows[0];
  if (!row) return { failedCount: 0, lockedUntil: null };
  return {
    failedCount: Number(row.failed_count),
    lockedUntil: row.locked_until ? new Date(row.locked_until as string) : null,
  };
}

export async function writeLockState(state: LockState): Promise<void> {
  await sqlOrThrow()`
    insert into auth_state (id, failed_count, locked_until, updated_at)
    values (1, ${state.failedCount}, ${state.lockedUntil}, now())
    on conflict (id) do update
      set failed_count = excluded.failed_count,
          locked_until = excluded.locked_until,
          updated_at = now()`;
}
