"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import { refNo } from "@/lib/references/labels";
import { addReference, type AddReferenceState } from "./actions";

const looksLikeUrl = (text: string) => /^(https?:\/\/)?[^\s/]+\.[^\s]{2,}/i.test(text.trim());

// "+ Add Reference" 버튼과 수집 패널.
// - URL을 붙여넣으면 바로 저장한다 (사용자 조작 10초 이내, PRD Must 1)
// - 패널이 닫혀 있어도 라이브러리 화면 아무 데서나 URL을 붙여넣으면 열리고 저장된다
// - 저장 뒤에도 패널이 열려 있어 다음 URL을 이어서 넣을 수 있다
export function AddReference({ children }: { children: React.ReactNode }) {
  const [open, setOpen] = useState(false);
  const [state, action, pending] = useActionState<AddReferenceState, FormData>(addReference, { kind: "idle" });
  const [history, setHistory] = useState<AddReferenceState[]>([]);
  const formRef = useRef<HTMLFormElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const lastState = useRef(state);

  // 결과가 나오면 최근 기록에 쌓고 입력칸을 비운다
  useEffect(() => {
    if (state === lastState.current || state.kind === "idle") return;
    lastState.current = state;
    setHistory((h) => [state, ...h].slice(0, 5));
    if (state.kind !== "failed" && inputRef.current) inputRef.current.value = "";
    inputRef.current?.focus();
  }, [state]);

  useEffect(() => {
    if (open) inputRef.current?.focus();
  }, [open]);

  // 화면 아무 곳에서나 URL 붙여넣기 → 패널 열고 저장
  useEffect(() => {
    function onPaste(e: ClipboardEvent) {
      const target = e.target as HTMLElement | null;
      if (target?.closest("input, textarea, [contenteditable='true']")) return;
      const text = e.clipboardData?.getData("text") ?? "";
      if (!looksLikeUrl(text)) return;
      e.preventDefault();
      setOpen(true);
      requestAnimationFrame(() => {
        if (!inputRef.current || !formRef.current) return;
        inputRef.current.value = text.trim();
        formRef.current.requestSubmit();
      });
    }
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") setOpen(false);
    }
    document.addEventListener("paste", onPaste);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("paste", onPaste);
      document.removeEventListener("keydown", onKey);
    };
  }, []);

  return (
    <div className="border-b border-line pb-6">
      <div className="flex flex-wrap items-end justify-between gap-6">
        {children}
        <button
          type="button"
          onClick={() => setOpen((o) => !o)}
          aria-expanded={open}
          aria-controls="add-reference-panel"
          className="group flex items-center gap-3"
        >
          <span className="grid size-9 place-items-center bg-foreground text-white transition-transform group-hover:rotate-90">
            {open ? "×" : "+"}
          </span>
          <span className="font-serif text-lg italic">Add Reference</span>
        </button>
      </div>

      {open && (
        <section id="add-reference-panel" className="animate-fade-in mt-5 border border-foreground bg-paper p-5 sm:p-6">
          <form ref={formRef} action={action} className="flex flex-col gap-3 sm:flex-row sm:items-end">
            <label className="flex flex-1 flex-col gap-1">
              <span className="caption">Paste a URL</span>
              <input
                ref={inputRef}
                name="url"
                type="text"
                inputMode="url"
                autoComplete="off"
                spellCheck={false}
                required
                placeholder="https://… 를 붙여넣으면 바로 저장됩니다"
                onPaste={(e) => {
                  const text = e.clipboardData.getData("text");
                  if (!looksLikeUrl(text)) return;
                  e.preventDefault();
                  e.currentTarget.value = text.trim();
                  formRef.current?.requestSubmit();
                }}
                className="border-b border-line bg-transparent py-2 text-base outline-none placeholder:text-muted/70 focus:border-foreground"
              />
            </label>
            <button
              type="submit"
              disabled={pending}
              className="bg-foreground px-6 py-2.5 font-serif text-base italic text-white disabled:opacity-50"
            >
              {pending ? "Collecting…" : "Save"}
            </button>
          </form>

          <p className="note mt-3">
            페이지를 읽는 데 최대 10초가 걸립니다. 기다리지 않고 다음 URL을 이어서 넣어도 됩니다. 이미지 선택은 다음 단계에서 열립니다.
          </p>

          {history.length > 0 && (
            <ol className="mt-4 divide-y divide-line border-t border-line" aria-live="polite">
              {history.map((h, i) => (
                <li key={i} className="flex flex-wrap items-baseline gap-x-3 gap-y-1 py-2.5 text-[13px]">
                  <Result state={h} />
                </li>
              ))}
            </ol>
          )}
        </section>
      )}
    </div>
  );
}

function Result({ state }: { state: AddReferenceState }) {
  if (state.kind === "saved") {
    return (
      <>
        <a href={`#ref-${state.id}`} className="font-mono text-[11px] underline-offset-2 hover:underline">
          {refNo(state.id)}
        </a>
        <span>저장됨 · Link Only{state.title ? ` — ${state.title}` : ""}</span>
        {state.note && <span className="w-full text-muted">{state.note}</span>}
      </>
    );
  }
  if (state.kind === "duplicate") {
    return (
      <>
        <a href={`#ref-${state.id}`} className="font-mono text-[11px] underline-offset-2 hover:underline">
          {refNo(state.id)}
        </a>
        <span>이미 저장된 페이지입니다. 새 카드를 만들지 않았습니다.</span>
      </>
    );
  }
  if (state.kind === "failed") {
    return (
      <>
        <span className="font-mono text-[11px]">Failed</span>
        <span>{state.reason}</span>
      </>
    );
  }
  return null;
}
