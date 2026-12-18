"use client";

import { useActionState, useMemo, useState } from "react";
import type { FormState } from "./actions";

export type TagOption = { id: string; name: string; labelKo: string | null; terms: string; path: string; single: boolean };

// Standard Tag 붙이기·바꾸기. 영어 이름, 한국어 이름, 한국어 검색어로 찾는다.
// 단일 선택 축에서 고르면 그 축의 기존 태그와 바뀐다(서버에서 규칙을 다시 확인한다).
export function TagAdder({ action, id, options, current }: { action: (p: FormState, f: FormData) => Promise<FormState>; id: number; options: TagOption[]; current: string[] }) {
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const [state, run, pending] = useActionState(action, null);
  const matches = useMemo(() => {
    const s = q.trim().toLowerCase();
    if (!s) return [];
    return options.filter((o) => !current.includes(o.id) && (o.name.toLowerCase().includes(s) || o.terms.includes(s) || o.path.toLowerCase().includes(s))).slice(0, 12);
  }, [q, options, current]);

  if (!open) {
    return (
      <div>
        <button type="button" onClick={() => setOpen(true)} className="font-serif text-[15px] italic underline underline-offset-4 hover:opacity-60">
          + Add or change tag
        </button>
        {state && <p role="status" className="mt-2 text-[12px] text-muted">{state.ok ? "" : "⚠ "}{state.message}</p>}
      </div>
    );
  }
  return (
    <div className="border border-line bg-paper p-3">
      <div className="flex items-center gap-2">
        <input autoFocus value={q} onChange={(e) => setQ(e.target.value)} placeholder="태그 찾기 (예: 오크, diffused, 따뜻한)"
          aria-label="붙일 태그 찾기"
          className="min-w-0 flex-1 border border-line bg-transparent px-3 py-2 text-[13px] focus:border-foreground focus:outline-none" />
        <button type="button" onClick={() => { setOpen(false); setQ(""); }} className="note px-2 hover:text-foreground">닫기</button>
      </div>
      {q.trim() && matches.length === 0 && <p className="note mt-3">맞는 태그가 없습니다. 목록에 없는 특징은 Descriptive Tags에 적어 주세요.</p>}
      <ul className="mt-2 max-h-72 overflow-y-auto">
        {matches.map((o) => (
          <li key={o.id}>
            <form action={(f) => { run(f); setQ(""); }}>
              <input type="hidden" name="id" value={id} />
              <input type="hidden" name="tagId" value={o.id} />
              <button type="submit" disabled={pending} className="flex w-full items-baseline justify-between gap-3 border-b border-line px-1 py-2 text-left hover:bg-surface disabled:opacity-50">
                <span className="text-[13px]">
                  {o.name}
                  {o.labelKo && <span className="ml-1.5 text-muted">{o.labelKo}</span>}
                </span>
                <span className="note shrink-0 text-right">{o.path}{o.single ? " · 바꾸기" : ""}</span>
              </button>
            </form>
          </li>
        ))}
      </ul>
      {state && <p role="status" className="mt-2 text-[12px] text-muted">{state.ok ? "" : "⚠ "}{state.message}</p>}
    </div>
  );
}
