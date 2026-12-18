"use server";

import { redirect } from "next/navigation";
import { refresh } from "next/cache";
import { after } from "next/server";
import { isLoggedIn } from "@/lib/auth/session";
import { processQueue } from "@/lib/analysis/queue";
import { updateLimits } from "@/lib/analysis/usage";

// 한도 바꾸기 (PLAN 9번). 로그인을 다시 확인하고, 값 범위를 서버에서 검사한다.
export async function saveLimits(formData: FormData) {
  if (!(await isLoggedIn())) redirect("/login");
  const daily = Number(formData.get("daily"));
  const budget = Number(formData.get("budget"));
  if (!Number.isInteger(daily) || daily < 0 || daily > 1000) redirect("/settings?error=daily");
  if (!Number.isFinite(budget) || budget < 0 || budget > 1000) redirect("/settings?error=budget");
  await updateLimits(daily, Math.round(budget * 100) / 100);
  // 한도를 올렸으면 대기 중인 분석을 바로 이어서 한다
  after(() => processQueue());
  refresh();
  redirect("/settings?saved=1");
}
