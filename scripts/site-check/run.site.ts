import { writeFileSync } from "node:fs";
import path from "node:path";
import { it } from "vitest";
import { fetchImageForHash, inspectPage } from "@/lib/collect/inspect-page";
import { checkUrl } from "@/lib/collect/url-safety";
import samples from "./samples.json";

// PLAN 6번: 대상 사이트별 샘플 URL 10개로 실제 수집 코드를 돌려 보고 수집 상태를 판정한다.
// 데이터베이스에는 아무것도 저장하지 않는다. 결과는 scripts/site-check/result.json에 남긴다.
// 실행: npm run sites:check
//
// 판정 (PRD 4번 수집 상태)
// - Complete: 200px 이상 이미지를 받아 해시까지 계산했고 제목도 있다
// - Partial: 이미지는 받았지만 제목이 없거나, 작은 이미지만 있다
// - Link Only: 이미지를 얻지 못했다 (링크로 저장됨)
// - Failed: URL 자체가 거절됐다 (저장되지 않음)

type Row = { site: string; url: string; status: string; ms: number; images: number; small: number; title: string | null; note: string | null };

it("사이트별 수집 시험", async () => {
  const rows: Row[] = [];
  for (const [site, urls] of Object.entries(samples)) {
    if (site.startsWith("_") || (process.env.SITE && process.env.SITE !== site)) continue;
    for (const url of urls as string[]) {
      const started = Date.now();
      const check = checkUrl(url);
      if (!check.ok) {
        rows.push({ site, url, status: "Failed", ms: 0, images: 0, small: 0, title: null, note: check.reason });
        continue;
      }
      const page = await inspectPage(check.url);
      const large = page.candidates.filter((c) => !c.small);
      const small = page.candidates.length - large.length;
      let status = "Link Only";
      let note = page.collectNote;
      const first = large[0] ?? page.candidates[0];
      if (first) {
        const img = await fetchImageForHash(first.url);
        if (!img.ok) note = `이미지 후보는 있으나 받기 실패: ${img.reason}`;
        else status = large.length > 0 && page.metadata.title ? "Complete" : "Partial";
      }
      const row = { site, url, status, ms: Date.now() - started, images: large.length, small, title: page.metadata.title, note };
      rows.push(row);
      console.log(`${site.padEnd(16)} ${status.padEnd(9)} ${String(row.ms).padStart(6)}ms 큰${large.length}/작은${small}  ${url}${note ? "  — " + note : ""}`);
      await new Promise((r) => setTimeout(r, 800)); // 같은 사이트에 몰아서 요청하지 않도록 잠깐 쉰다
    }
  }
  writeFileSync(path.join(import.meta.dirname, process.env.SITE ? `result-${process.env.SITE}.json` : "result.json"), JSON.stringify({ at: new Date().toISOString(), rows }, null, 2));
});
