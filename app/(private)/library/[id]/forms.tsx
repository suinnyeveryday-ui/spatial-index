"use client";

import { useActionState, useState } from "react";
import { useFormStatus } from "react-dom";
import type { FormState } from "./actions";

// 상세 화면의 작은 폼들. 서버에서 돌려준 안내 문구를 폼 옆에 보여 준다.

type Act = (prev: FormState, form: FormData) => Promise<FormState>;

export function ActionForm({ action, id, children, className = "", hidden }: { action: Act; id: number; children: React.ReactNode; className?: string; hidden?: Record<string, string> }) {
  const [state, run] = useActionState(action, null);
  return (
    <form action={run} className={className}>
      <input type="hidden" name="id" value={id} />
      {hidden && Object.entries(hidden).map(([k, v]) => <input key={k} type="hidden" name={k} value={v} />)}
      {children}
      {state && (
        <p role="status" className={`mt-2 text-[12px] ${state.ok ? "text-muted" : "text-foreground"}`}>
          {state.ok ? "" : "⚠ "}
          {state.message}
        </p>
      )}
    </form>
  );
}

export function Submit({ children, variant = "solid", className = "" }: { children: React.ReactNode; variant?: "solid" | "line" | "text"; className?: string }) {
  const { pending } = useFormStatus();
  const look =
    variant === "solid"
      ? "bg-foreground px-4 py-2 text-white hover:opacity-80"
      : variant === "line"
        ? "border border-foreground px-4 py-2 hover:bg-foreground hover:text-white"
        : "text-muted hover:text-foreground";
  return (
    <button type="submit" disabled={pending} aria-busy={pending} className={`font-serif text-[15px] italic disabled:opacity-50 ${look} ${className}`}>
      {pending ? "…" : children}
    </button>
  );
}

/** 작은 × 버튼 하나짜리 폼 (태그 빼기) */
export function RemoveButton({ action, id, hidden, label }: { action: Act; id: number; hidden: Record<string, string>; label: string }) {
  const [state, run, pending] = useActionState(action, null);
  return (
    <form action={run} className="contents">
      <input type="hidden" name="id" value={id} />
      {Object.entries(hidden).map(([k, v]) => <input key={k} type="hidden" name={k} value={v} />)}
      <button type="submit" disabled={pending} aria-label={label} title={state && !state.ok ? state.message : label}
        className="px-1.5 text-muted hover:text-foreground disabled:opacity-40">
        ×
      </button>
    </form>
  );
}

/** 삭제 전 확인: 첫 번째 누름은 확인 문구만 보여 주고, 두 번째에서 지운다 */
export function DeleteReference({ action, id, label }: { action: Act; id: number; label: string }) {
  const [asking, setAsking] = useState(false);
  const [state, run, pending] = useActionState(action, null);
  if (!asking) {
    return (
      <button type="button" onClick={() => setAsking(true)} className="font-serif text-[15px] italic text-muted underline underline-offset-4 hover:text-foreground">
        Delete reference
      </button>
    );
  }
  return (
    <form action={run} role="alertdialog" aria-label="레퍼런스 삭제 확인" className="border border-foreground bg-paper p-4">
      <input type="hidden" name="id" value={id} />
      <input type="hidden" name="confirm" value="delete" />
      <p className="text-[13px] leading-relaxed">
        <strong>{label}</strong>을(를) 삭제할까요? 태그·메모·추가 출처·분석 기록이 함께 지워지며 되돌릴 수 없습니다.
      </p>
      <div className="mt-3 flex gap-3">
        <button type="submit" disabled={pending} className="bg-foreground px-4 py-2 font-serif text-[15px] italic text-white disabled:opacity-50">
          {pending ? "삭제 중…" : "삭제"}
        </button>
        <button type="button" onClick={() => setAsking(false)} className="border border-line px-4 py-2 font-serif text-[15px] italic">
          취소
        </button>
      </div>
      {state && !state.ok && <p className="mt-2 text-[12px]">⚠ {state.message}</p>}
    </form>
  );
}
