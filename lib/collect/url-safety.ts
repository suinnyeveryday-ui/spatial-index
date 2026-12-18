// URL 수집 보안 규칙 (PRD 7번 「URL 수집 보안」)
// - http/https만, 기본 포트(80/443)만, 주소 안의 아이디·비밀번호 금지
// - localhost, 사설 IP, 링크 로컬, 멀티캐스트 등 내부망 주소 차단
// 순수 함수만 두어 테스트하기 쉽게 한다. 실제 연결 때의 검사는 safe-fetch.ts가 이 함수를 다시 부른다.
import { isIP } from "node:net";

export type UrlCheck = { ok: true; url: URL } | { ok: false; reason: string };

const BLOCKED_HOST_SUFFIXES = [".localhost", ".local", ".internal", ".lan", ".home.arpa"];

/** 사용자가 붙여넣은 글을 URL로 바꾸고, 형식과 주소 규칙을 검사한다. */
export function checkUrl(input: string): UrlCheck {
  const text = input.trim();
  if (!text) return { ok: false, reason: "URL을 붙여넣어 주세요." };
  let url: URL;
  try {
    url = new URL(/^[a-z][a-z0-9+.-]*:/i.test(text) ? text : `https://${text}`);
  } catch {
    return { ok: false, reason: "URL 형식이 아닙니다. 주소를 다시 확인해 주세요." };
  }
  if (url.protocol !== "http:" && url.protocol !== "https:") {
    return { ok: false, reason: "http 또는 https 주소만 저장할 수 있습니다." };
  }
  if (url.username || url.password) {
    return { ok: false, reason: "아이디나 비밀번호가 들어 있는 주소는 저장하지 않습니다." };
  }
  const host = url.hostname.replace(/^\[|\]$/g, "").toLowerCase();
  if (!host.includes(".") && !isIP(host)) {
    return { ok: false, reason: "내부망 주소는 저장하지 않습니다." };
  }
  if (host === "localhost" || BLOCKED_HOST_SUFFIXES.some((s) => host.endsWith(s))) {
    return { ok: false, reason: "내부망 주소(localhost 등)는 저장하지 않습니다." };
  }
  if (isIP(host) && isBlockedAddress(host)) {
    return { ok: false, reason: "내부망 IP 주소는 저장하지 않습니다." };
  }
  if (url.port && url.port !== "80" && url.port !== "443") {
    return { ok: false, reason: "기본 포트가 아닌 주소는 저장하지 않습니다." };
  }
  url.hash = "";
  return { ok: true, url };
}

function ipv4ToInt(ip: string): number {
  return ip.split(".").reduce((n, part) => (n << 8) + Number(part), 0) >>> 0;
}

const BLOCKED_V4: [string, number][] = [
  ["0.0.0.0", 8], // 이 네트워크
  ["10.0.0.0", 8], // 사설망
  ["100.64.0.0", 10], // 통신사 공유 주소
  ["127.0.0.0", 8], // 자기 자신
  ["169.254.0.0", 16], // 링크 로컬 (클라우드 메타데이터 주소 포함)
  ["172.16.0.0", 12], // 사설망
  ["192.0.0.0", 24],
  ["192.0.2.0", 24], // 문서용
  ["192.168.0.0", 16], // 사설망
  ["198.18.0.0", 15], // 성능 시험용
  ["198.51.100.0", 24],
  ["203.0.113.0", 24],
  ["224.0.0.0", 4], // 멀티캐스트
  ["240.0.0.0", 4], // 예약
];

/** 공개 인터넷 주소가 아니면 true. IPv4와 IPv6 모두 검사한다. */
export function isBlockedAddress(address: string): boolean {
  const kind = isIP(address);
  if (kind === 4) {
    const n = ipv4ToInt(address);
    return BLOCKED_V4.some(([base, bits]) => {
      const mask = bits === 0 ? 0 : (~0 << (32 - bits)) >>> 0;
      return (n & mask) === (ipv4ToInt(base) & mask);
    });
  }
  if (kind === 6) {
    const a = address.toLowerCase();
    // IPv4를 담은 IPv6 주소(::ffff:127.0.0.1)는 안의 IPv4로 검사한다
    const mapped = a.match(/^::ffff:(\d+\.\d+\.\d+\.\d+)$/);
    if (mapped) return isBlockedAddress(mapped[1]);
    if (a === "::" || a === "::1") return true;
    if (/^f[cd]/.test(a)) return true; // 고유 로컬 fc00::/7
    if (/^fe[89ab]/.test(a)) return true; // 링크 로컬 fe80::/10
    if (/^ff/.test(a)) return true; // 멀티캐스트
    if (a.startsWith("64:ff9b:") || a.startsWith("2001:db8")) return true; // 변환·문서용
    return false;
  }
  return true; // IP가 아니면 막는다
}
