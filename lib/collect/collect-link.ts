import "server-only";
import { decodeHtml, detectPlatform, extractMetadata, type PageMetadata } from "./page-metadata";
import { safeFetch } from "./safe-fetch";

// URL 하나를 읽어 링크로 저장할 내용을 만든다 (PLAN 4번: 이미지 없이 링크만)
// 올바르고 안전한 URL은 페이지를 읽지 못해도 저장한다. 이유는 collectNote로 남겨 화면에 보여 준다. (PRD Must 1, D-032)

export type LinkDraft = {
  pageUrl: string;
  sourcePlatform: string;
  metadata: PageMetadata;
  collectNote: string | null;
};

const HTML_TYPES = ["text/html", "application/xhtml+xml"];

export async function collectLink(url: URL): Promise<LinkDraft> {
  const base = { pageUrl: url.toString(), sourcePlatform: detectPlatform(url) };
  const empty: PageMetadata = { title: null, description: null, siteName: null, author: null };
  const res = await safeFetch(url);

  if (!res.ok) {
    const notes: Record<typeof res.failure, string> = {
      timeout: "10초 안에 페이지가 응답하지 않아 링크로 저장했습니다.",
      too_large: "페이지가 10MB를 넘어 내용을 읽지 않고 링크로 저장했습니다.",
      blocked_redirect: "안전하지 않은 주소로 이동하는 페이지라 내용을 읽지 않고 링크로 저장했습니다.",
      too_many_redirects: "주소 이동이 너무 많아 링크로 저장했습니다.",
      dns: "사이트 주소를 찾지 못해 링크로 저장했습니다. 주소가 맞는지 확인해 주세요.",
      network: "페이지에 연결하지 못해 링크로 저장했습니다.",
    };
    return { ...base, metadata: empty, collectNote: notes[res.failure] };
  }

  if (res.status === 401 || res.status === 403) {
    return { ...base, metadata: empty, collectNote: "로그인이 필요한 페이지라 내용을 가져오지 못해 링크로 저장했습니다." };
  }
  if (res.status >= 400) {
    return { ...base, metadata: empty, collectNote: `페이지를 열 수 없어(HTTP ${res.status}) 링크로 저장했습니다.` };
  }

  const type = res.contentType.split(";")[0].trim();
  if (type === "application/pdf") {
    return { ...base, metadata: empty, collectNote: "PDF 링크라 링크로 저장했습니다." };
  }
  if (type.startsWith("video/")) {
    return { ...base, metadata: empty, collectNote: "영상 링크라 링크로 저장했습니다." };
  }
  if (!HTML_TYPES.includes(type)) {
    return { ...base, metadata: empty, collectNote: "웹페이지가 아닌 파일이라 링크로 저장했습니다." };
  }

  const metadata = extractMetadata(decodeHtml(res.body, res.contentType));
  return { ...base, metadata, collectNote: metadata.title ? null : "페이지에서 제목을 찾지 못했습니다." };
}
