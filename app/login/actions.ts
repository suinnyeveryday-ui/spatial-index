"use server";

import { redirect } from "next/navigation";
import { afterFailure, afterSuccess, isLocked, remainingLockMinutes } from "@/lib/auth/lockout";
import { readLockState, writeLockState } from "@/lib/auth/lock-store";
import { checkAdminPassword } from "@/lib/auth/password";
import { startSession } from "@/lib/auth/session";

export type LoginState = { error?: string };

export async function login(_prev: LoginState, formData: FormData): Promise<LoginState> {
  const password = String(formData.get("password") ?? "");
  if (!password) return { error: "비밀번호를 입력해 주세요." };

  const now = new Date();
  let state;
  try {
    state = await readLockState();
  } catch {
    return { error: "지금은 로그인할 수 없습니다. 잠시 뒤 다시 시도해 주세요." };
  }

  // 잠겨 있으면 비밀번호를 확인하지 않는다. (잠긴 동안의 시도는 횟수에 넣지 않는다)
  if (isLocked(state, now)) {
    return { error: `로그인이 잠겼습니다. ${remainingLockMinutes(state, now)}분 뒤 다시 시도해 주세요.` };
  }

  if (!checkAdminPassword(password)) {
    const next = afterFailure(state, now);
    await writeLockState(next);
    if (isLocked(next, now)) {
      return { error: "비밀번호를 5번 틀려 15분 동안 로그인이 잠겼습니다." };
    }
    return { error: `비밀번호가 맞지 않습니다. (${next.failedCount}/5)` };
  }

  await writeLockState(afterSuccess());
  await startSession();
  redirect("/library");
}
