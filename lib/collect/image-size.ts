// 이미지 앞부분 바이트만 보고 형식과 가로·세로 크기를 읽는다. 승인된 형식(JPEG, PNG, GIF, WebP, AVIF)만 알아본다.
// 외부 라이브러리 없이 각 형식의 머리 부분 구조만 읽는다.

export type ImageFormat = "jpeg" | "png" | "gif" | "webp" | "avif";
export type ImageInfo = { format: ImageFormat; width: number | null; height: number | null };

export const APPROVED_FORMATS: ImageFormat[] = ["jpeg", "png", "gif", "webp", "avif"];

export function readImageInfo(buf: Buffer): ImageInfo | null {
  if (buf.length < 12) return null;

  // PNG: 8바이트 서명 뒤 IHDR에 가로·세로
  if (buf.readUInt32BE(0) === 0x89504e47) {
    return { format: "png", width: buf.length >= 24 ? buf.readUInt32BE(16) : null, height: buf.length >= 24 ? buf.readUInt32BE(20) : null };
  }
  // GIF: "GIF8" 뒤 6바이트째부터 가로·세로(작은 쪽부터 저장)
  if (buf.toString("ascii", 0, 4) === "GIF8") {
    return { format: "gif", width: buf.readUInt16LE(6), height: buf.readUInt16LE(8) };
  }
  // WebP: RIFF....WEBP 뒤 VP8 / VP8L / VP8X 묶음
  if (buf.toString("ascii", 0, 4) === "RIFF" && buf.toString("ascii", 8, 12) === "WEBP") {
    const chunk = buf.toString("ascii", 12, 16);
    if (chunk === "VP8X" && buf.length >= 30) {
      return { format: "webp", width: 1 + buf.readUIntLE(24, 3), height: 1 + buf.readUIntLE(27, 3) };
    }
    if (chunk === "VP8L" && buf.length >= 25) {
      const bits = buf.readUInt32LE(21);
      return { format: "webp", width: 1 + (bits & 0x3fff), height: 1 + ((bits >> 14) & 0x3fff) };
    }
    if (chunk === "VP8 " && buf.length >= 30) {
      return { format: "webp", width: buf.readUInt16LE(26) & 0x3fff, height: buf.readUInt16LE(28) & 0x3fff };
    }
    return { format: "webp", width: null, height: null };
  }
  // AVIF: ftyp 상자에 avif/avis, 크기는 ispe 상자에
  if (buf.toString("ascii", 4, 8) === "ftyp" && /avi[fs]/.test(buf.toString("ascii", 8, 32))) {
    const at = buf.indexOf("ispe");
    if (at > 0 && buf.length >= at + 16) {
      return { format: "avif", width: buf.readUInt32BE(at + 8), height: buf.readUInt32BE(at + 12) };
    }
    return { format: "avif", width: null, height: null };
  }
  // JPEG: FFD8로 시작, SOF 표시(FFC0~FFCF 중 일부)에 세로·가로
  if (buf[0] === 0xff && buf[1] === 0xd8) {
    let i = 2;
    while (i + 9 < buf.length) {
      if (buf[i] !== 0xff) {
        i++;
        continue;
      }
      const marker = buf[i + 1];
      if (marker === 0xff) {
        i++;
        continue;
      }
      const isSof = marker >= 0xc0 && marker <= 0xcf && marker !== 0xc4 && marker !== 0xc8 && marker !== 0xcc;
      if (isSof) return { format: "jpeg", width: buf.readUInt16BE(i + 7), height: buf.readUInt16BE(i + 5) };
      if (marker === 0xd8 || (marker >= 0xd0 && marker <= 0xd7) || marker === 0x01) {
        i += 2;
        continue;
      }
      i += 2 + buf.readUInt16BE(i + 2);
    }
    return { format: "jpeg", width: null, height: null };
  }
  return null;
}
