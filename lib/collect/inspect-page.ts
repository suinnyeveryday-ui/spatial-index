import "server-only";
import { createHash } from "node:crypto";
import { decodeHtml, detectPlatform, extractMetadata, type PageMetadata } from "./page-metadata";
import { extractImageCandidates } from "./image-candidates";
import { APPROVED_FORMATS, readImageInfo, type ImageFormat } from "./image-size";
import { FETCH_TIMEOUT_MS, safeFetch, type FetchFailure } from "./safe-fetch";

// 페이지를 한 번 읽어 링크 정보와 이미지 후보를 함께 만든다 (PLAN 5번)
// 시스템 처리 시간은 전체 10초 안: 페이지를 읽고 남은 시간 안에 이미지 앞부분만 받아 크기를 잰다.

export const MIN_SIDE = 200; // 가로나 세로가 이보다 작으면 기본 제외 (PRD Must 1)
export const MAX_SHOWN = 20; // 선택 화면에 보여 주는 최대 장수
const PROBE_BYTES = 256 * 1024;
const PROBE_CONCURRENCY = 6;
const IMAGE_ACCEPT = "image/avif,image/webp,image/png,image/jpeg,image/gif;q=0.9,*/*;q=0.1";

export type ImageCandidate = {
  url: string;
  width: number | null;
  height: number | null;
  format: ImageFormat | null;
  small: boolean; // 200px 미만이라 기본 제외
};

export type PageInspection = {
  pageUrl: string;
  sourcePlatform: string;
  metadata: PageMetadata;
  collectNote: string | null;
  candidates: ImageCandidate[];
};

const EMPTY: PageMetadata = { title: null, description: null, siteName: null, author: null };

const FAILURE_NOTES: Record<FetchFailure, string> = {
  timeout: "10초 안에 페이지가 응답하지 않아 링크로 저장했습니다.",
  too_large: "페이지가 10MB를 넘어 내용을 읽지 않고 링크로 저장했습니다.",
  blocked_redirect: "안전하지 않은 주소로 이동하는 페이지라 내용을 읽지 않고 링크로 저장했습니다.",
  too_many_redirects: "주소 이동이 너무 많아 링크로 저장했습니다.",
  dns: "사이트 주소를 찾지 못해 링크로 저장했습니다. 주소가 맞는지 확인해 주세요.",
  network: "페이지에 연결하지 못해 링크로 저장했습니다.",
};

async function mapLimit<T, R>(items: T[], limit: number, fn: (item: T) => Promise<R>): Promise<R[]> {
  const results: R[] = new Array(items.length);
  let next = 0;
  await Promise.all(
    Array.from({ length: Math.min(limit, items.length) }, async () => {
      while (next < items.length) {
        const i = next++;
        results[i] = await fn(items[i]);
      }
    }),
  );
  return results;
}

export async function inspectPage(url: URL): Promise<PageInspection> {
  const deadline = Date.now() + FETCH_TIMEOUT_MS;
  const base = { pageUrl: url.toString(), sourcePlatform: detectPlatform(url) };
  const linkOnly = (collectNote: string): PageInspection => ({ ...base, metadata: EMPTY, collectNote, candidates: [] });

  const res = await safeFetch(url);
  if (!res.ok) return linkOnly(FAILURE_NOTES[res.failure]);
  if (res.status === 401 || res.status === 403) return linkOnly("로그인이 필요한 페이지라 이미지를 가져오지 못해 링크로 저장했습니다.");
  if (res.status >= 400) return linkOnly(`페이지를 열 수 없어(HTTP ${res.status}) 링크로 저장했습니다.`);

  const type = res.contentType.split(";")[0].trim();
  if (type === "application/pdf") return linkOnly("PDF 링크라 링크로 저장했습니다.");
  if (type.startsWith("video/")) return linkOnly("영상 링크라 링크로 저장했습니다.");
  if (type.startsWith("image/")) {
    // 이미지 주소를 바로 넣은 경우: 그 이미지 하나가 후보다
    const info = readImageInfo(res.body);
    if (!info) return linkOnly("승인되지 않은 이미지 형식이라 링크로 저장했습니다.");
    const small = info.width !== null && info.height !== null && (info.width < MIN_SIDE || info.height < MIN_SIDE);
    return { ...base, metadata: EMPTY, collectNote: null, candidates: [{ url: res.finalUrl.toString(), ...info, small }] };
  }
  if (type !== "text/html" && type !== "application/xhtml+xml") return linkOnly("웹페이지가 아닌 파일이라 링크로 저장했습니다.");

  const html = decodeHtml(res.body, res.contentType);
  const metadata = extractMetadata(html);
  const raw = extractImageCandidates(html, res.finalUrl);

  // 남은 시간 안에서 이미지 앞부분을 받아 실제 형식과 크기를 확인한다
  const remaining = Math.max(0, deadline - Date.now());
  const stop = AbortSignal.timeout(Math.max(remaining, 1));
  const probed = await mapLimit(raw, PROBE_CONCURRENCY, async (c): Promise<ImageCandidate | null> => {
    if (stop.aborted) return { url: c.url, width: c.hintWidth, height: c.hintHeight, format: null, small: isSmall(c.hintWidth, c.hintHeight) };
    const r = await safeFetch(new URL(c.url), { accept: IMAGE_ACCEPT, readLimit: PROBE_BYTES, signal: stop, timeoutMs: remaining || 1 });
    if (!r.ok) {
      // 시간이 다 돼서 못 잰 후보는 크기를 모르는 채로 남기고, 막히거나 없는 이미지는 뺀다
      return r.failure === "timeout" ? { url: c.url, width: c.hintWidth, height: c.hintHeight, format: null, small: isSmall(c.hintWidth, c.hintHeight) } : null;
    }
    if (r.status >= 400) return null;
    const info = readImageInfo(r.body);
    if (!info || !APPROVED_FORMATS.includes(info.format)) return null;
    return { url: r.finalUrl.toString(), ...info, small: isSmall(info.width, info.height) };
  });

  const seen = new Set<string>();
  const candidates = probed.filter((c): c is ImageCandidate => {
    if (!c || seen.has(c.url)) return false;
    seen.add(c.url);
    return true;
  });
  // 큰 이미지를 먼저 최대 20장, 작은 이미지는 "작은 이미지도 보기"용으로 뒤에 둔다
  const large = candidates.filter((c) => !c.small).slice(0, MAX_SHOWN);
  const small = candidates.filter((c) => c.small).slice(0, MAX_SHOWN);

  return {
    ...base,
    metadata,
    collectNote: candidates.length === 0 ? "페이지에서 저장할 수 있는 이미지를 찾지 못해 링크로 저장했습니다." : null,
    candidates: [...large, ...small],
  };
}

function isSmall(w: number | null, h: number | null) {
  return (w !== null && w < MIN_SIDE) || (h !== null && h < MIN_SIDE);
}

export type FetchedImage =
  | { ok: true; url: string; hash: string; format: ImageFormat; width: number | null; height: number | null }
  | { ok: false; reason: string };

/**
 * 저장할 이미지를 잠깐 받아 형식을 확인하고 해시값을 계산한다. 받은 이미지 데이터는 함수가 끝나면 버려진다.
 * (PRD 7번: 영구 사본은 저장하지 않고 해시값만 남긴다)
 */
export async function fetchImageForHash(imageUrl: string): Promise<FetchedImage> {
  const r = await safeFetch(new URL(imageUrl), { accept: IMAGE_ACCEPT });
  if (!r.ok) return { ok: false, reason: r.failure === "timeout" ? "이미지를 10초 안에 받지 못했습니다." : "이미지를 받지 못했습니다." };
  if (r.status >= 400) return { ok: false, reason: `이미지를 열 수 없습니다(HTTP ${r.status}).` };
  const info = readImageInfo(r.body);
  if (!info || !APPROVED_FORMATS.includes(info.format)) return { ok: false, reason: "승인되지 않은 이미지 형식입니다." };
  const hash = createHash("sha256").update(r.body).digest("hex");
  return { ok: true, url: imageUrl, hash, ...info };
}
