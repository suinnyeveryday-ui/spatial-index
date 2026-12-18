import type { Metadata } from "next";
import { Cormorant_Garamond, Geist, Geist_Mono, Noto_Sans_KR, Noto_Serif_KR } from "next/font/google";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

// 영문 제목용 세리프. 인덱스 수첩의 인쇄물 느낌을 낸다.
const cormorant = Cormorant_Garamond({
  variable: "--font-cormorant",
  subsets: ["latin"],
  weight: ["300", "400", "500"],
  style: ["normal", "italic"],
});

// 한글 글꼴. 한글 글자 묶음은 미리 불러오기 대상이 아니라서 preload를 끈다.
const notoKr = Noto_Sans_KR({
  variable: "--font-noto-kr",
  weight: ["300", "400", "700"],
  preload: false,
});

const notoSerifKr = Noto_Serif_KR({
  variable: "--font-noto-serif-kr",
  weight: ["300", "400"],
  preload: false,
});

export const metadata: Metadata = {
  title: "Spatial Index",
  description: "Collect spaces. Decode aesthetics.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  const fonts = [geistSans, geistMono, cormorant, notoKr, notoSerifKr].map((f) => f.variable).join(" ");
  return (
    <html lang="ko" className={`${fonts} h-full antialiased`}>
      <body className="min-h-full flex flex-col">{children}</body>
    </html>
  );
}
