import type { Metadata } from "next";
import { HeroBackdrop } from "@/app/components/hero-backdrop";
import { SiteHeader } from "@/app/components/site-header";
import { LoginForm } from "./login-form";

export const metadata: Metadata = { title: "로그인 · Spatial Index" };

// 로그인 화면: 시안 히어로와 같은 배경 위에 제목과 비밀번호 입력칸을 둔다.
export default function LoginPage() {
  return (
    <div className="relative flex min-h-screen flex-col overflow-hidden">
      <HeroBackdrop />
      <SiteHeader />

      <main className="flex flex-1 flex-col justify-center gap-12 px-6 sm:px-10 lg:px-24">
        <div>
          <p className="caption mb-6">Reference archive · AE/static</p>
          <h1 className="text-4xl leading-tight sm:text-6xl">
            <span className="font-light">공간을 모으고,</span>
            <br />
            <span className="font-bold">감각으로 다시 찾다.</span>
          </h1>
        </div>
        <LoginForm />
      </main>

      <footer className="px-6 pb-8 sm:px-10 lg:px-24">
        <p className="caption">Collect spaces. Decode aesthetics.</p>
        <p className="caption mt-1">Private library · Authorized access only</p>
      </footer>
    </div>
  );
}
