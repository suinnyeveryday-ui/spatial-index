import type { Metadata } from "next";
import Image from "next/image";
import { Sheet } from "@/app/components/sheet";
import { IndexBoard } from "./index-board";
import { LoginForm } from "./login-form";

export const metadata: Metadata = { title: "로그인 · Spatial Index" };

// 로그인 화면: 인덱스 수첩 한 장. 왼쪽에 제목과 비밀번호 칸, 나머지는 눌러 볼 수 있는 이미지 카드.
export default function LoginPage() {
  return (
    <Sheet left={["Private library", "Designed by AE/static"]} right={["Collect spaces. Decode aesthetics.", "Vol. 01 — 2026"]}>
      <IndexBoard
        intro={
          <div className="flex h-full flex-col">
            <div className="flex items-center gap-3">
              <Image src="/brand/logo.svg" alt="AE/static" width={96} height={22} priority />
              <span className="note">Spatial Index</span>
            </div>

            <div className="mt-16 lg:mt-24">
              <p className="note text-foreground">Reference archive</p>
              <h1 className="mt-3 font-serif text-5xl font-light leading-[1.05] sm:text-6xl">
                Collect spaces.
                <br />
                <span className="italic">Decode aesthetics.</span>
              </h1>
              <p className="mt-6 max-w-sm text-sm leading-relaxed text-muted">
                공간을 모으고, 감각으로 다시 찾는 개인 레퍼런스 수첩입니다.
              </p>
            </div>

            <div className="mt-12">
              <LoginForm />
            </div>
          </div>
        }
      />
    </Sheet>
  );
}
