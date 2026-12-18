"use server";

import { refresh } from "next/cache";
import { after } from "next/server";
import { processQueue } from "@/lib/analysis/queue";
import { isLoggedIn } from "@/lib/auth/session";
import { inspectPage, type ImageCandidate } from "@/lib/collect/inspect-page";
import { saveImages, type SaveResult } from "@/lib/collect/save-images";
import { checkUrl } from "@/lib/collect/url-safety";
import type { PageInspection } from "@/lib/collect/inspect-page";
import { insertLinkOnly, saveDraft, takeCollectSlot, takeDraft } from "@/lib/references/store";

export type { SaveResult };

// 새로 저장한 레퍼런스가 있으면 응답을 보낸 뒤 바로 분석을 시작한다 (D-102). 분석을 기다리지 않고 다음 URL을 넣을 수 있다.
function analyzeSoon(items: SaveResult[]) {
  if (items.some((i) => i.kind === "saved")) after(() => processQueue());
}

export type AddReferenceState =
  | { kind: "idle" }
  | { kind: "results"; items: SaveResult[]; ms: number }
  | { kind: "choose"; draftId: string; pageUrl: string; title: string | null; candidates: ImageCandidate[] };

const fail = (reason: string): AddReferenceState => ({ kind: "results", items: [{ kind: "failed", reason }], ms: 0 });

// 고른 이미지를 하나도 받지 못하면 링크로라도 저장한다 (D-032 "올바른 URL은 반드시 저장")
async function saveImagesOrLink(page: PageInspection, urls: string[]): Promise<SaveResult[]> {
  const results = await saveImages(page, urls);
  if (results.length === 0 || results.some((r) => r.kind !== "failed")) return results;
  const saved = await insertLinkOnly({ ...page, collectNote: "이미지를 받지 못해 링크로 저장했습니다." });
  return [
    ...results,
    saved.created
      ? { kind: "saved", id: saved.id, title: page.metadata.title, hasImage: false, note: "이미지를 받지 못해 링크로 저장했습니다." }
      : { kind: "duplicate", id: saved.id },
  ];
}

// URL을 받아 페이지를 읽는다 (PLAN 4·5번). 모든 Server Action은 로그인을 다시 확인한다. (PRD 7번 접근 보호)
// - 큰 이미지 후보가 1장이면 고르지 않고 바로 저장
// - 2장 이상이거나 작은 이미지만 있으면 선택 화면
// - 이미지가 없으면 링크로 저장
export async function addReference(_prev: AddReferenceState, formData: FormData): Promise<AddReferenceState> {
  if (!(await isLoggedIn())) return fail("로그인이 필요합니다. 다시 로그인해 주세요.");

  const check = checkUrl(String(formData.get("url") ?? ""));
  if (!check.ok) return fail(check.reason); // Failed: 저장하지 않고 이유만 안내 (D-032)

  const started = Date.now();
  try {
    if (!(await takeCollectSlot())) return fail("잠깐 사이에 너무 많이 수집했습니다. 1분 뒤 다시 시도해 주세요.");

    const page = await inspectPage(check.url);
    const large = page.candidates.filter((c) => !c.small);

    if (page.candidates.length === 0) {
      const saved = await insertLinkOnly(page);
      refresh();
      const item: SaveResult = saved.created
        ? { kind: "saved", id: saved.id, title: page.metadata.title, hasImage: false, note: page.collectNote }
        : { kind: "duplicate", id: saved.id };
      analyzeSoon([item]);
      return { kind: "results", items: [item], ms: Date.now() - started };
    }

    if (large.length === 1) {
      const items = await saveImagesOrLink(page, [large[0].url]);
      refresh();
      analyzeSoon(items);
      return { kind: "results", items, ms: Date.now() - started };
    }

    const draftId = await saveDraft(page);
    return { kind: "choose", draftId, pageUrl: page.pageUrl, title: page.metadata.title, candidates: page.candidates };
  } catch {
    return fail("저장하지 못했습니다. 잠시 뒤 다시 시도해 주세요.");
  }
}

// 선택 화면에서 고른 이미지를 저장한다. 고른 주소가 실제 후보였는지 서버에 보관한 목록으로 다시 확인한다.
// imageUrls가 비어 있으면 "링크만 저장".
export async function saveSelection(draftId: string, imageUrls: string[]): Promise<SaveResult[]> {
  if (!(await isLoggedIn())) return [{ kind: "failed", reason: "로그인이 필요합니다. 다시 로그인해 주세요." }];
  try {
    const page = await takeDraft(draftId);
    if (!page) return [{ kind: "failed", reason: "선택 시간이 지났습니다. URL을 다시 넣어 주세요." }];

    if (imageUrls.length === 0) {
      const saved = await insertLinkOnly({ ...page, collectNote: "이미지를 고르지 않고 링크로 저장했습니다." });
      refresh();
      const items: SaveResult[] = [
        saved.created
          ? { kind: "saved", id: saved.id, title: page.metadata.title, hasImage: false, note: null }
          : { kind: "duplicate", id: saved.id },
      ];
      analyzeSoon(items);
      return items;
    }

    const allowed = new Set(page.candidates.map((c) => c.url));
    const chosen = [...new Set(imageUrls)].filter((u) => allowed.has(u)).slice(0, 20);
    const results = await saveImagesOrLink(page, chosen);
    refresh();
    analyzeSoon(results);
    return results;
  } catch {
    return [{ kind: "failed", reason: "저장하지 못했습니다. 잠시 뒤 다시 시도해 주세요." }];
  }
}
