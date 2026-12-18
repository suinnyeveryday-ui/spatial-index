import "server-only";
import {
  attachSource,
  findByImage,
  insertImageReference,
  type ExistingRef,
} from "@/lib/references/store";
import { fetchImageForHash, type PageInspection } from "./inspect-page";

// 고른 이미지를 하나씩 레퍼런스로 저장한다 (PRD Must 1 중복 규칙)
// 1) 이미지 주소가 같으면 같은 이미지  2) 받은 이미지의 해시값이 같으면 같은 이미지
// 같은 페이지면 "이미 저장됨", 다른 페이지면 기존 레퍼런스에 추가 출처로 연결(새 레퍼런스와 재분석 없음)

export type SaveResult =
  | { kind: "saved"; id: number; title: string | null; hasImage: boolean; note: string | null }
  | { kind: "duplicate"; id: number }
  | { kind: "source_added"; id: number }
  | { kind: "failed"; reason: string };

async function resolveExisting(ref: ExistingRef, page: PageInspection, imageUrl: string): Promise<SaveResult> {
  const added = await attachSource(ref, page, imageUrl);
  return added ? { kind: "source_added", id: ref.id } : { kind: "duplicate", id: ref.id };
}

export async function saveImage(page: PageInspection, imageUrl: string): Promise<SaveResult> {
  const byUrl = await findByImage({ url: imageUrl });
  if (byUrl) return resolveExisting(byUrl, page, imageUrl);

  const img = await fetchImageForHash(imageUrl);
  if (!img.ok) return { kind: "failed", reason: img.reason };

  const byHash = await findByImage({ hash: img.hash });
  if (byHash) return resolveExisting(byHash, page, imageUrl);

  const id = await insertImageReference(page, { imageUrl, hash: img.hash, width: img.width, height: img.height });
  if (id !== null) return { kind: "saved", id, title: page.metadata.title, hasImage: true, note: null };

  // 같은 이미지가 동시에 저장된 경우
  const again = (await findByImage({ url: imageUrl })) ?? (await findByImage({ hash: img.hash }));
  return again ? resolveExisting(again, page, imageUrl) : { kind: "failed", reason: "저장하지 못했습니다." };
}

/** 여러 장을 차례로 저장한다. 같은 요청 안에서도 중복 규칙이 그대로 적용되도록 한 장씩 처리한다. */
export async function saveImages(page: PageInspection, imageUrls: string[]): Promise<SaveResult[]> {
  const results: SaveResult[] = [];
  for (const url of imageUrls) {
    try {
      results.push(await saveImage(page, url));
    } catch {
      results.push({ kind: "failed", reason: "저장하지 못했습니다." });
    }
  }
  return results;
}
