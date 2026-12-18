"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import { refNo } from "@/lib/references/labels";
import { addReference, type AddReferenceState, type SaveResult } from "./actions";
import { ImagePicker } from "./image-picker";

const looksLikeUrl = (text: string) => /^(https?:\/\/)?[^\s/]+\.[^\s]{2,}/i.test(text.trim());
type Choice = Extract<AddReferenceState, { kind: "choose" }>;

// "+ Add Reference" 버튼과 수집 패널.
// - URL을 붙여넣으면 바로 저장한다 (사용자 조작 10초 이내, PRD Must 1)
// - 패널이 닫혀 있어도 라이브러리 화면 아무 데서나 URL을 붙여넣으면 열리고 저장된다
// - 이미지 후보가 여러 장이면 선택 화면을 띄운다 (PLAN 5번)
// - 저장 뒤에도 패널이 열려 있어 다음 URL을 이어서 넣을 수 있다
export function AddReference({ children }: { children: React.ReactNode }) {
  const [open, setOpen] = useState(false);
  const [history, setHistory] = useState<SaveResult[]>([]);
  const [choice, setChoice] = useState<Choice | null>(null);
  const formRef = useRef<HTMLFormElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const pushResults = (items: SaveResult[]) => setHistory((h) => [...items, ...h].slice(0, 8));

  // 결과가 나오면 기록에 쌓거나 선택 화면을 연다
  const [, action, pending] = useActionState<AddReferenceState, FormData>(async (prev, formData) => {
    const next = await addReference(prev, formData);
    if (next.kind === "choose") {
      setChoice(next);
    } else if (next.kind === "results") {
      pushResults(next.items);
      if (next.items.some((i) => i.kind !== "failed") && inputRef.current) inputRef.current.value = "";
      inputRef.current?.focus();
    }
    return next;
  }, { kind: "idle" });

  useEffect(() => {
    if (open) inputRef.current?.focus();
  }, [open]);

  // 화면 아무 곳에서나 URL 붙여넣기 → 패널 열고 저장
  useEffect(() => {
    function onPaste(e: ClipboardEvent) {
      const target = e.target as HTMLElement | null;
      if (target?.closest("input, textarea, [contenteditable='true'], [role='dialog']")) return;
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
      if (e.key === "Escape" && !document.querySelector("[role='dialog']")) setOpen(false);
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
              {pending ? "Reading page…" : "Save"}
            </button>
          </form>

          <p className="note mt-3">
            페이지와 이미지를 읽는 데 최대 10초가 걸립니다. 이미지가 여러 장이면 고르는 화면이 뜨고, 1장이면 바로 저장됩니다.
          </p>

          {history.length > 0 && (
            <ol className="mt-4 divide-y divide-line border-t border-line" aria-live="polite">
              {history.map((h, i) => (
                <li key={i} className="flex flex-wrap items-baseline gap-x-3 gap-y-1 py-2.5 text-[13px]">
                  <Result item={h} />
                </li>
              ))}
            </ol>
          )}
        </section>
      )}

      {choice && (
        <ImagePicker
          choice={choice}
          onDone={(items) => {
            pushResults(items);
            setChoice(null);
            if (inputRef.current) inputRef.current.value = "";
            inputRef.current?.focus();
          }}
          onCancel={() => {
            setChoice(null);
            inputRef.current?.focus();
          }}
        />
      )}
    </div>
  );
}

function NoLink({ id }: { id: number }) {
  return (
    <a href={`#ref-${id}`} className="font-mono text-[11px] underline-offset-2 hover:underline">
      {refNo(id)}
    </a>
  );
}

function Result({ item }: { item: SaveResult }) {
  switch (item.kind) {
    case "saved":
      return (
        <>
          <NoLink id={item.id} />
          <span>
            저장됨 · {item.hasImage ? "이미지" : "Link Only"}
            {item.title ? ` — ${item.title}` : ""}
          </span>
          {item.note && <span className="w-full text-muted">{item.note}</span>}
        </>
      );
    case "duplicate":
      return (
        <>
          <NoLink id={item.id} />
          <span>이미 저장됨. 새 카드를 만들지 않았습니다.</span>
        </>
      );
    case "source_added":
      return (
        <>
          <NoLink id={item.id} />
          <span>같은 이미지가 이미 있어 이 페이지를 추가 출처로 연결했습니다.</span>
        </>
      );
    case "failed":
      return (
        <>
          <span className="font-mono text-[11px]">Failed</span>
          <span>{item.reason}</span>
        </>
      );
  }
}
