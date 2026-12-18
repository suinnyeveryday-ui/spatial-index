"use client";

import { useActionState } from "react";
import { login, type LoginState } from "./actions";

// 시안의 검정 사각 버튼과 밑줄 입력칸으로 만든 로그인 양식.
export function LoginForm() {
  const [state, action, pending] = useActionState<LoginState, FormData>(login, {});
  return (
    <form action={action} className="flex w-full max-w-sm flex-col gap-6">
      <label className="flex flex-col gap-2">
        <span className="caption text-foreground">Password</span>
        <input
          type="password"
          name="password"
          autoComplete="current-password"
          required
          autoFocus
          aria-describedby={state.error ? "login-error" : undefined}
          className="border-b border-foreground/60 bg-transparent py-2 text-base outline-none placeholder:text-muted focus:border-foreground"
          placeholder="관리자 비밀번호"
        />
      </label>
      <button
        type="submit"
        disabled={pending}
        className="bg-foreground px-5 py-3 text-left text-sm text-white transition-opacity hover:opacity-85 disabled:opacity-50"
      >
        {pending ? "확인 중…" : "로그인"}
      </button>
      <p id="login-error" role="alert" className="min-h-5 text-sm">
        {state.error}
      </p>
    </form>
  );
}
