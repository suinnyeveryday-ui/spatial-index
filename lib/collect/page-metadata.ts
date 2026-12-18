import * as cheerio from "cheerio";

// 페이지 글자에서 제목·설명·사이트 이름·작성자만 읽는다.
// 페이지의 스크립트는 실행하지 않고, 읽은 글은 신뢰하지 않는 데이터로 다룬다(길이 제한, 공백 정리).

export type PageMetadata = {
  title: string | null;
  description: string | null;
  siteName: string | null;
  author: string | null;
};

const LIMITS = { title: 300, description: 1000, siteName: 120, author: 200 };

function clean(value: string | undefined | null, max: number): string | null {
  if (!value) return null;
  // 제어 문자를 지우고 공백을 하나로 줄인다
  const text = value.replace(/[\u0000-\u001f\u007f]/g, " ").replace(/\s+/g, " ").trim();
  if (!text) return null;
  return text.length > max ? `${text.slice(0, max - 1)}…` : text;
}

export function extractMetadata(html: string): PageMetadata {
  const $ = cheerio.load(html);
  const meta = (...keys: string[]) => {
    for (const key of keys) {
      const value = $(`meta[property="${key}"], meta[name="${key}"]`).first().attr("content");
      if (value?.trim()) return value;
    }
    return null;
  };
  return {
    title: clean(meta("og:title", "twitter:title") ?? $("title").first().text(), LIMITS.title),
    description: clean(meta("og:description", "description", "twitter:description"), LIMITS.description),
    siteName: clean(meta("og:site_name", "application-name"), LIMITS.siteName),
    author: clean(meta("author", "article:author"), LIMITS.author),
  };
}

/** 응답 바이트를 글자로 바꾼다. Content-Type이나 meta charset에 적힌 인코딩을 따르고, 모르면 UTF-8로 읽는다. */
export function decodeHtml(body: Buffer, contentType: string): string {
  const fromHeader = contentType.match(/charset=["']?([\w-]+)/i)?.[1];
  const head = body.subarray(0, 4096).toString("latin1");
  const fromMeta = head.match(/<meta[^>]+charset=["']?([\w-]+)/i)?.[1];
  for (const label of [fromHeader, fromMeta, "utf-8"]) {
    if (!label) continue;
    try {
      return new TextDecoder(label).decode(body);
    } catch {
      // 모르는 인코딩 이름이면 다음 후보로
    }
  }
  return body.toString("utf8");
}

// 초기 대상 플랫폼 (PLAN 6번). 그 밖의 사이트는 도메인 이름을 출처로 쓴다.
const PLATFORMS: [string, string][] = [
  ["pinterest.", "Pinterest"],
  ["pin.it", "Pinterest"],
  ["are.na", "Are.na"],
  ["cosmos.so", "Cosmos.so"],
  ["archive.org", "Archive.org"],
  ["anothergraphic.org", "Another Graphic"],
  ["savee.it", "SAVE E"],
  ["savee.com", "SAVE E"],
  ["architextures.org", "Architextures"],
];

export function detectPlatform(url: URL): string {
  const host = url.hostname.toLowerCase().replace(/^www\./, "");
  for (const [key, name] of PLATFORMS) {
    if (key.endsWith(".") ? host.startsWith(key) || host.includes(`.${key}`) : host === key || host.endsWith(`.${key}`)) {
      return name;
    }
  }
  return host;
}
