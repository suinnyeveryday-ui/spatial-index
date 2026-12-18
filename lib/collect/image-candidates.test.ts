import { describe, expect, it } from "vitest";
import { extractImageCandidates } from "./image-candidates";
import { readImageInfo } from "./image-size";

const page = new URL("https://studio.example.com/projects/house");

describe("이미지 후보 뽑기", () => {
  it("대표 이미지를 먼저, 본문 이미지는 순서대로, 같은 주소는 한 번만", () => {
    const html = `<meta property="og:image" content="/cover.jpg">
      <img src="/a.jpg" width="1200" height="800">
      <img src="https://studio.example.com/cover.jpg">
      <img srcset="/b-400.jpg 400w, /b-1600.jpg 1600w" src="/b-400.jpg">
      <img data-src="/lazy.webp" src="data:image/gif;base64,R0lGOD">
      <img src="/logo.svg"> <img src="http://localhost/x.png"> <img src="http://10.0.0.1/y.png">`;
    const list = extractImageCandidates(html, page);
    expect(list.map((c) => c.url)).toEqual([
      "https://studio.example.com/cover.jpg",
      "https://studio.example.com/a.jpg",
      "https://studio.example.com/b-1600.jpg",
      "https://studio.example.com/lazy.webp",
    ]);
    expect(list[0].fromMeta).toBe(true);
    expect(list[1]).toMatchObject({ hintWidth: 1200, hintHeight: 800 });
  });

  it("Pinterest처럼 크기만 다른 같은 이미지는 한 번만", () => {
    const html = `<meta property="og:image" content="https://i.pinimg.com/736x/2e/01/a.jpg">
      <img src="https://i.pinimg.com/originals/2e/01/a.jpg"> <img src="https://i.pinimg.com/236x/9f/02/b.jpg">`;
    expect(extractImageCandidates(html, page).map((c) => c.url)).toEqual([
      "https://i.pinimg.com/736x/2e/01/a.jpg",
      "https://i.pinimg.com/236x/9f/02/b.jpg",
    ]);
  });

  it("후보는 정한 개수까지만 뽑는다", () => {
    const html = Array.from({ length: 30 }, (_, i) => `<img src="/i${i}.jpg">`).join("");
    expect(extractImageCandidates(html, page, 20)).toHaveLength(20);
  });
});

describe("이미지 크기 읽기", () => {
  it("PNG와 GIF의 가로·세로를 읽는다", () => {
    const png = Buffer.alloc(24);
    png.writeUInt32BE(0x89504e47, 0);
    png.writeUInt32BE(640, 16);
    png.writeUInt32BE(480, 20);
    expect(readImageInfo(png)).toEqual({ format: "png", width: 640, height: 480 });

    const gif = Buffer.from("GIF89a\x90\x01\x2c\x01\x00\x00", "latin1"); // 400 x 300
    expect(readImageInfo(gif)).toEqual({ format: "gif", width: 400, height: 300 });
  });

  it("JPEG의 SOF 표시에서 크기를 읽는다", () => {
    // FFD8, APP0(길이 16), SOF0(높이 150, 너비 220)
    const jpeg = Buffer.from([
      0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, ...Array(14).fill(0),
      0xff, 0xc0, 0x00, 0x11, 0x08, 0x00, 0x96, 0x00, 0xdc, 0x03, ...Array(9).fill(0),
    ]);
    expect(readImageInfo(jpeg)).toEqual({ format: "jpeg", width: 220, height: 150 });
  });

  it("승인되지 않은 형식(SVG 글자 등)은 알아보지 않는다", () => {
    expect(readImageInfo(Buffer.from("<svg xmlns='http://www.w3.org/2000/svg'></svg>"))).toBeNull();
  });
});
