"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { saveSelection, type AddReferenceState, type SaveResult } from "./actions";

type Choice = Extract<AddReferenceState, { kind: "choose" }>;

// 이미지 선택 화면 (PRD Must 1)
// - 큰 이미지만 먼저 보여 주고, 200px 미만은 "작은 이미지도 보기"로 펼친다
// - 여러 장을 고르면 각각 레퍼런스가 된다. 숫자 키 없이 클릭만으로 고를 수 있게 카드 전체가 버튼이다
// - 외부 이미지는 원본 주소를 그대로 보여 주고(사본 저장 없음), 주소 정보는 보내지 않는다
export function ImagePicker({
  choice,
  onDone,
  onCancel,
}: {
  choice: Choice;
  onDone: (items: SaveResult[]) => void;
  onCancel: () => void;
}) {
  const large = choice.candidates.filter((c) => !c.small);
  const small = choice.candidates.filter((c) => c.small);
  const [showSmall, setShowSmall] = useState(large.length === 0);
  const [selected, setSelected] = useState<string[]>(large.length > 0 ? [large[0].url] : []);
  const [broken, setBroken] = useState<Set<string>>(new Set());
  const [pending, startTransition] = useTransition();
  const dialogRef = useRef<HTMLDivElement>(null);

  const visible = (showSmall ? [...large, ...small] : large).filter((c) => !broken.has(c.url));
  const toggle = (url: string) =>
    setSelected((s) => (s.includes(url) ? s.filter((u) => u !== url) : [...s, url]));

  const submit = (urls: string[]) =>
    startTransition(async () => {
      onDone(await saveSelection(choice.draftId, urls));
    });

  useEffect(() => {
    dialogRef.current?.focus();
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape" && !pending) onCancel();
      if (e.key === "Enter" && (e.metaKey || e.ctrlKey) && selected.length > 0 && !pending) submit(selected);
    }
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  });

  const host = new URL(choice.pageUrl).hostname.replace(/^www\./, "");

  return (
    <div className="fixed inset-0 z-50 flex items-stretch justify-center bg-black/35 p-0 sm:p-6 lg:p-10">
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="picker-title"
        tabIndex={-1}
        className="animate-fade-in flex w-full max-w-6xl flex-col bg-paper outline-none"
      >
        <header className="flex flex-wrap items-end justify-between gap-4 border-b border-line px-6 py-5 sm:px-8">
          <div className="min-w-0">
            <p className="caption">{host} · 이미지 {large.length}장{small.length > 0 ? ` (작은 이미지 ${small.length}장 제외)` : ""}</p>
            <h2 id="picker-title" className="mt-2 truncate font-serif text-3xl font-light">
              {choice.title ?? "Choose images"}
            </h2>
          </div>
          <div className="flex items-center gap-5 text-sm">
            <button type="button" className="note hover:text-foreground" onClick={() => setSelected(visible.map((c) => c.url))}>
              모두 선택
            </button>
            <button type="button" className="note hover:text-foreground" onClick={() => setSelected([])}>
              선택 해제
            </button>
            {small.length > 0 && (
              <label className="flex items-center gap-2">
                <input type="checkbox" checked={showSmall} onChange={(e) => setShowSmall(e.target.checked)} className="accent-foreground" />
                <span className="note text-foreground">작은 이미지도 보기</span>
              </label>
            )}
          </div>
        </header>

        <div className="min-h-0 flex-1 overflow-y-auto px-6 py-6 sm:px-8">
          {visible.length === 0 ? (
            <p className="text-sm text-muted">보여 줄 수 있는 이미지가 없습니다. 링크만 저장할 수 있습니다.</p>
          ) : (
            <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
              {visible.map((c, i) => {
                const order = selected.indexOf(c.url);
                const on = order >= 0;
                return (
                  <li key={c.url}>
                    <button
                      type="button"
                      onClick={() => toggle(c.url)}
                      aria-pressed={on}
                      aria-label={`후보 ${i + 1}${c.width ? `, ${c.width}×${c.height}` : ""}${on ? ", 선택됨" : ""}`}
                      className={`group relative block aspect-[3/4] w-full overflow-hidden bg-surface transition-[transform,box-shadow] duration-300 hover:-translate-y-0.5 focus-visible:ring-1 focus-visible:ring-foreground ${on ? "ring-2 ring-foreground" : ""}`}
                    >
                      {/* 외부 원본 이미지를 그대로 보여 준다. next/image는 임의의 외부 주소를 서버에서 다시 받으므로 쓰지 않는다 */}
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={c.url}
                        alt=""
                        loading="lazy"
                        referrerPolicy="no-referrer"
                        onError={() => setBroken((b) => new Set(b).add(c.url))}
                        className={`absolute inset-0 size-full object-cover transition duration-500 group-hover:scale-[1.03] ${on ? "" : "opacity-85"}`}
                      />
                      <span className={`caption absolute left-0 top-0 px-2.5 py-1.5 ${on ? "bg-foreground text-white" : "bg-paper text-foreground"}`}>
                        {on ? `✓ ${String(order + 1).padStart(2, "0")}` : String(i + 1).padStart(2, "0")}
                      </span>
                      <span className="absolute bottom-0 right-0 bg-paper/90 px-2 py-1 font-mono text-[10px] text-muted">
                        {c.width && c.height ? `${c.width}×${c.height}` : "size ?"}
                        {c.small ? " · small" : ""}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        <footer className="flex flex-wrap items-center justify-between gap-4 border-t border-line px-6 py-4 sm:px-8">
          <button type="button" disabled={pending} onClick={() => submit([])} className="note hover:text-foreground disabled:opacity-50">
            이미지 없이 링크만 저장
          </button>
          <div className="flex items-center gap-4">
            <button type="button" disabled={pending} onClick={onCancel} className="note hover:text-foreground disabled:opacity-50">
              취소
            </button>
            <button
              type="button"
              disabled={pending || selected.length === 0}
              onClick={() => submit(selected)}
              className="bg-foreground px-6 py-2.5 font-serif text-base italic text-white disabled:opacity-40"
            >
              {pending ? "Saving…" : `Save ${selected.length} ${selected.length === 1 ? "image" : "images"}`}
            </button>
          </div>
        </footer>
      </div>
    </div>
  );
}
