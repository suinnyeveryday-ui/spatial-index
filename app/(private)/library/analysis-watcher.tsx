"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";

// 분석 대기(Pending) 카드가 화면에 있으면 잠시마다 화면을 새로 받아, 분석이 끝난 카드가 Indexed로 바뀌게 한다.
// 너무 오래 계속하지 않도록 약 3분 뒤 멈춘다. 다시 보려면 새로고침하면 된다.
export function AnalysisWatcher({ active }: { active: boolean }) {
  const router = useRouter();
  useEffect(() => {
    if (!active) return;
    let count = 0;
    const timer = setInterval(() => {
      if (document.visibilityState !== "visible") return;
      count++;
      router.refresh();
      if (count >= 30) clearInterval(timer);
    }, 6000);
    return () => clearInterval(timer);
  }, [active, router]);
  return null;
}
