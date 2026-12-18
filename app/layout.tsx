import type { Metadata } from "next";
import { Geist, Geist_Mono, Noto_Sans_KR } from "next/font/google";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

// 한글 글꼴. 한글 글자 묶음은 미리 불러오기 대상이 아니라서 preload를 끈다.
const notoKr = Noto_Sans_KR({
  variable: "--font-noto-kr",
  weight: ["300", "400", "700"],
  preload: false,
});

export const metadata: Metadata = {
  title: "Spatial Index",
  description: "Collect spaces. Decode aesthetics.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="ko"
      className={`${geistSans.variable} ${geistMono.variable} ${notoKr.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col">{children}</body>
    </html>
  );
}
