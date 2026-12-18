"use server";

import { refresh } from "next/cache";
import { isLoggedIn } from "@/lib/auth/session";
import { collectLink } from "@/lib/collect/collect-link";
import { checkUrl } from "@/lib/collect/url-safety";
import { findLinkOnly, insertLinkOnly, takeCollectSlot } from "@/lib/references/store";

export type AddReferenceState =
  | { kind: "idle" }
  | { kind: "saved"; id: number; title: string | null; note: string | null; ms: number }
  | { kind: "duplicate"; id: number }
  | { kind: "failed"; reason: string };

// URL을 받아 레퍼런스로 저장한다 (PLAN 4번). 모든 Server Action은 로그인을 다시 확인한다. (PRD 7번 접근 보호)
export async function addReference(_prev: AddReferenceState, formData: FormData): Promise<AddReferenceState> {
  if (!(await isLoggedIn())) return { kind: "failed", reason: "로그인이 필요합니다. 다시 로그인해 주세요." };

  const check = checkUrl(String(formData.get("url") ?? ""));
  if (!check.ok) return { kind: "failed", reason: check.reason }; // Failed: 저장하지 않고 이유만 안내 (D-032)

  const started = Date.now();
  try {
    const pageUrl = check.url.toString();
    const existing = await findLinkOnly(pageUrl);
    if (existing !== null) return { kind: "duplicate", id: existing };

    if (!(await takeCollectSlot())) {
      return { kind: "failed", reason: "잠깐 사이에 너무 많이 수집했습니다. 1분 뒤 다시 시도해 주세요." };
    }

    const draft = await collectLink(check.url);
    const saved = await insertLinkOnly(draft);
    refresh();
    if (!saved.created) return { kind: "duplicate", id: saved.id };
    return { kind: "saved", id: saved.id, title: draft.metadata.title, note: draft.collectNote, ms: Date.now() - started };
  } catch {
    return { kind: "failed", reason: "저장하지 못했습니다. 잠시 뒤 다시 시도해 주세요." };
  }
}
