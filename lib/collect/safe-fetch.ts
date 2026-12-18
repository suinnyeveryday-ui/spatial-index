import "server-only";
import http from "node:http";
import https from "node:https";
import { lookup as dnsLookup, type LookupAddress } from "node:dns";
import zlib from "node:zlib";
import { checkUrl, isBlockedAddress } from "./url-safety";

// 외부 페이지를 안전하게 가져온다 (PRD 7번)
// - 실제로 연결하는 IP를 연결 직전에 검사한다 (DNS가 내부 주소를 돌려주는 경우 차단)
// - 리디렉션은 자동으로 따라가지 않고, 한 번씩 주소 규칙을 다시 검사한다 (최대 5번)
// - 전체 10초, 응답 10MB(압축을 푼 크기 기준)까지만 받는다

export const FETCH_TIMEOUT_MS = 10_000;
export const MAX_BYTES = 10 * 1024 * 1024;
const MAX_REDIRECTS = 5;

export type FetchFailure =
  | "timeout"
  | "too_large"
  | "blocked_redirect"
  | "too_many_redirects"
  | "dns"
  | "network";

export type FetchResult =
  | { ok: true; finalUrl: URL; status: number; contentType: string; body: Buffer }
  | { ok: false; failure: FetchFailure; detail?: string };

class BlockedAddressError extends Error {}

// 연결 직전 호출되는 주소 확인 함수. 내부망 IP가 하나라도 나오면 연결하지 않는다.
function safeLookup(
  hostname: string,
  options: { all?: boolean },
  callback: (err: NodeJS.ErrnoException | null, address: string | LookupAddress[], family?: number) => void,
) {
  dnsLookup(hostname, { all: true }, (err, addresses) => {
    if (err) return callback(err, "");
    const list = addresses as LookupAddress[];
    if (list.length === 0 || list.some((a) => isBlockedAddress(a.address))) {
      return callback(new BlockedAddressError(`blocked ${hostname}`) as NodeJS.ErrnoException, "");
    }
    if (options.all) return callback(null, list);
    callback(null, list[0].address, list[0].family);
  });
}

function requestOnce(url: URL, signal: AbortSignal) {
  return new Promise<{ status: number; headers: http.IncomingHttpHeaders; body: Buffer }>((resolve, reject) => {
    const lib = url.protocol === "https:" ? https : http;
    const req = lib.request(
      url,
      {
        method: "GET",
        signal,
        lookup: safeLookup as unknown as typeof dnsLookup,
        headers: {
          "user-agent": "Mozilla/5.0 (compatible; SpatialIndexBot/0.1; private reference archive)",
          accept: "text/html,application/xhtml+xml;q=0.9,*/*;q=0.5",
          "accept-encoding": "gzip, deflate, br",
          "accept-language": "ko,en;q=0.8",
        },
      },
      (res) => {
        const status = res.statusCode ?? 0;
        // 리디렉션과 본문이 필요 없는 응답은 본문을 읽지 않는다
        if ((status >= 300 && status < 400) || status >= 400) {
          res.resume();
          return resolve({ status, headers: res.headers, body: Buffer.alloc(0) });
        }
        const declared = Number(res.headers["content-length"] ?? 0);
        if (declared > MAX_BYTES) {
          req.destroy();
          return reject(new Error("too_large"));
        }
        const encoding = String(res.headers["content-encoding"] ?? "").toLowerCase();
        const stream =
          encoding === "gzip" ? res.pipe(zlib.createGunzip())
          : encoding === "deflate" ? res.pipe(zlib.createInflate())
          : encoding === "br" ? res.pipe(zlib.createBrotliDecompress())
          : res;
        const chunks: Buffer[] = [];
        let size = 0;
        stream.on("data", (chunk: Buffer) => {
          size += chunk.length;
          if (size > MAX_BYTES) {
            req.destroy();
            stream.destroy();
            reject(new Error("too_large"));
            return;
          }
          chunks.push(chunk);
        });
        stream.on("end", () => resolve({ status, headers: res.headers, body: Buffer.concat(chunks) }));
        stream.on("error", reject);
      },
    );
    req.on("error", reject);
    req.end();
  });
}

export async function safeFetch(start: URL): Promise<FetchResult> {
  const signal = AbortSignal.timeout(FETCH_TIMEOUT_MS);
  let url = start;
  try {
    for (let hop = 0; hop <= MAX_REDIRECTS; hop++) {
      const res = await requestOnce(url, signal);
      if (res.status >= 300 && res.status < 400 && res.headers.location) {
        const next = checkUrl(new URL(res.headers.location, url).toString());
        if (!next.ok) return { ok: false, failure: "blocked_redirect", detail: next.reason };
        url = next.url;
        continue;
      }
      return {
        ok: true,
        finalUrl: url,
        status: res.status,
        contentType: String(res.headers["content-type"] ?? "").toLowerCase(),
        body: res.body,
      };
    }
    return { ok: false, failure: "too_many_redirects" };
  } catch (err) {
    if (signal.aborted) return { ok: false, failure: "timeout" };
    if (err instanceof BlockedAddressError) return { ok: false, failure: "blocked_redirect", detail: "내부망 주소로 연결됩니다." };
    const e = err as NodeJS.ErrnoException;
    if (e.message === "too_large") return { ok: false, failure: "too_large" };
    if (e.code === "ENOTFOUND" || e.code === "EAI_AGAIN") return { ok: false, failure: "dns" };
    return { ok: false, failure: "network", detail: e.code };
  }
}
