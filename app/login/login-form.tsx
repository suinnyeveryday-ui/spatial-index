"use client";

import { useActionState } from "react";
import { login, type LoginState } from "./actions";

// 밑줄 입력칸과, 시안의 "+ More Information"처럼 네모 속 더하기 표시가 붙은 버튼.
export function LoginForm() {
  const [state, action, pending] = useActionState<LoginState, FormData>(login, {});
  return (
    <form action={action} className="flex w-full max-w-xs flex-col gap-5">
      <label className="flex flex-col gap-1">
        <span className="caption">Password</span>
        <input
          type="password"
          name="password"
          autoComplete="current-password"
          required
          aria-describedby={state.error ? "login-error" : undefined}
          className="border-b border-line bg-transparent py-2 text-sm outline-none transition-colors placeholder:text-muted/70 focus:border-foreground"
          placeholder="관리자 비밀번호"
        />
      </label>
      <button type="submit" disabled={pending} className="group flex items-center gap-3 self-start text-sm disabled:opacity-50">
        <span className="grid size-8 place-items-center border border-foreground transition-colors group-hover:bg-foreground group-hover:text-white">
          {pending ? "…" : "+"}
        </span>
        <span className="font-serif text-base italic">{pending ? "Checking" : "Enter the index"}</span>
        <span className="sr-only">로그인</span>
      </button>
      <p id="login-error" role="alert" className="min-h-5 text-[13px]">
        {state.error}
      </p>
    </form>
  );
}
