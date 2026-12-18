import * as cheerio from "cheerio";
import { checkUrl } from "./url-safety";

// 페이지 글자에서 이미지 후보 주소를 뽑는다 (PRD Must 1)
// 대표 이미지(og:image 등)를 먼저, 그다음 본문 순서대로. 같은 주소는 한 번만, 안전 검사를 통과한 주소만.
// 크기는 여기서 모른다. 실제 크기는 이미지 앞부분을 받아 읽는다(inspect-page.ts).

export type RawCandidate = { url: string; hintWidth: number | null; hintHeight: number | null; fromMeta: boolean };

const SKIP_EXT = /\.(svg|ico)(\?|#|$)/i;

// 같은 이미지를 크기만 달리해 여러 번 싣는 이미지 서버는 크기 부분을 빼고 같은 이미지로 본다
// 예: Pinterest i.pinimg.com/736x/ab/… 와 /originals/ab/… (PLAN 6번 시험에서 발견)
function sameImageKey(url: URL): string {
  if (url.hostname === "i.pinimg.com") return url.hostname + url.pathname.replace(/^\/(\d+x\d*|originals)\//, "/");
  return url.toString();
}

// srcset에서 가장 큰 이미지를 고른다: "a.jpg 400w, b.jpg 1200w" → b.jpg
function largestFromSrcset(srcset: string): string | null {
  let best: { url: string; size: number } | null = null;
  for (const part of srcset.split(",")) {
    const [url, descriptor] = part.trim().split(/\s+/);
    if (!url) continue;
    const size = descriptor ? parseFloat(descriptor) || 1 : 1;
    if (!best || size > best.size) best = { url, size };
  }
  return best?.url ?? null;
}

const num = (v: string | undefined) => {
  const n = v ? parseInt(v, 10) : NaN;
  return Number.isFinite(n) && n > 0 ? n : null;
};

export function extractImageCandidates(html: string, pageUrl: URL, max = 40): RawCandidate[] {
  const $ = cheerio.load(html);
  const out: RawCandidate[] = [];
  const seen = new Set<string>();

  const add = (raw: string | undefined | null, hint: { w?: string; h?: string } = {}, fromMeta = false) => {
    if (!raw || out.length >= max) return;
    const text = raw.trim();
    if (!text || text.startsWith("data:") || SKIP_EXT.test(text)) return;
    let abs: string;
    try {
      abs = new URL(text, pageUrl).toString();
    } catch {
      return;
    }
    const check = checkUrl(abs);
    if (!check.ok) return;
    const key = sameImageKey(check.url);
    if (seen.has(key)) return;
    seen.add(key);
    out.push({ url: check.url.toString(), hintWidth: num(hint.w), hintHeight: num(hint.h), fromMeta });
  };

  for (const key of ["og:image:secure_url", "og:image", "twitter:image", "twitter:image:src"]) {
    $(`meta[property="${key}"], meta[name="${key}"]`).each((_, el) => {
      add($(el).attr("content"), {}, true);
    });
  }
  add($('link[rel="image_src"]').attr("href"), {}, true);

  $("picture source[srcset], img").each((_, el) => {
    const node = $(el);
    const srcset = node.attr("srcset") ?? node.attr("data-srcset");
    const src = (srcset && largestFromSrcset(srcset)) || node.attr("data-src") || node.attr("data-original") || node.attr("src");
    add(src, { w: node.attr("width"), h: node.attr("height") });
  });

  return out;
}
