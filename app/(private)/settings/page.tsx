import { Suspense } from "react";
import type { Metadata } from "next";
import { connection } from "next/server";
import { requireSession } from "@/lib/auth/session";
import { kstLabel, periodBounds } from "@/lib/analysis/limits";
import { analysisModel, analysisProvider } from "@/lib/analysis/model";
import { queueStatus } from "@/lib/analysis/queue";
import { usageSummary } from "@/lib/analysis/usage";
import { Bi } from "@/app/components/bi";
import { layerLabel, tagLabel, TAG_DISPLAY_LABELS, TAG_DISPLAY_VALUES } from "@/lib/display/labels";
import { getTagDisplay } from "@/lib/display/settings";
import { saveDisplay, saveLimits } from "./actions";

export const metadata: Metadata = { title: "Settings · Spatial Index" };

// 설정: AI 분석 한도와 이번 달 사용량 (PLAN 9번), 태그 표시 방식 (PLAN 11번). 화면 마무리는 PLAN 12번.
export default function SettingsPage({ searchParams }: PageProps<"/settings">) {
  return (
    <div className="px-6 py-10 sm:px-10">
      <p className="note">Settings</p>
      <h1 className="mt-1 font-serif text-[44px] leading-none">Usage, Limits &amp; Display</h1>
      <Suspense fallback={<p className="note mt-10">Loading…</p>}>
        <SettingsBody searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

const PROVIDER_LABEL = { anthropic: "Claude API", openai: "OpenAI API (임시, D-147)" } as const;

async function SettingsBody({ searchParams }: { searchParams: PageProps<"/settings">["searchParams"] }) {
  await requireSession();
  await connection();
  const sp = await searchParams;
  const [usage, queue, display] = await Promise.all([usageSummary(), queueStatus(), getTagDisplay()]);
  const bounds = periodBounds(new Date());
  const provider = analysisProvider();
  const dailyPct = usage.dailyLimit > 0 ? Math.min(100, (usage.today / usage.dailyLimit) * 100) : 100;
  const budgetPct = usage.monthlyBudget > 0 ? Math.min(100, (usage.spent / usage.monthlyBudget) * 100) : 100;

  return (
    <div className="mt-10 grid max-w-4xl gap-10 lg:grid-cols-2">
      <section aria-labelledby="usage-title">
        <h2 id="usage-title" className="caption border-b border-foreground pb-2">사용량 · 한국 시간 기준</h2>
        <Meter label="오늘 분석" value={`${usage.today} / ${usage.dailyLimit}건`} pct={dailyPct} note={`${kstLabel(bounds.nextDay)}에 초기화`} />
        <Meter
          label="이번 달 비용(어림)"
          value={`$${usage.spent.toFixed(3)} / $${usage.monthlyBudget.toFixed(2)}`}
          pct={budgetPct}
          note={`${kstLabel(bounds.nextMonth)}에 초기화`}
        />
        <dl className="mt-6 space-y-2 text-[13px]">
          <Row k="분석 대기" v={`${queue.waiting}건`} />
          <Row k="AI" v={provider ? `${PROVIDER_LABEL[provider]} · ${analysisModel(provider)}` : "꺼짐 (AI 키 없음)"} />
          <Row k="상태" v={usage.limit.blocked ? `${usage.limit.reason} 분석만 멈추고 저장은 계속됩니다.` : "분석 가능"} strong={usage.limit.blocked} />
        </dl>
      </section>

      <section aria-labelledby="limit-title">
        <h2 id="limit-title" className="caption border-b border-foreground pb-2">한도 바꾸기</h2>
        <form action={saveLimits} className="mt-5 space-y-5">
          <label className="block">
            <span className="text-[13px]">하루 분석 한도 (건)</span>
            <input name="daily" type="number" min={0} max={1000} step={1} required defaultValue={usage.dailyLimit}
              className="mt-1.5 w-full border border-line bg-transparent px-3 py-2 font-mono text-[14px] tabular-nums focus:border-foreground focus:outline-none" />
          </label>
          <label className="block">
            <span className="text-[13px]">월 예산 (USD)</span>
            <input name="budget" type="number" min={0} max={1000} step={0.01} required defaultValue={usage.monthlyBudget}
              className="mt-1.5 w-full border border-line bg-transparent px-3 py-2 font-mono text-[14px] tabular-nums focus:border-foreground focus:outline-none" />
          </label>
          <div className="flex items-center gap-4">
            <button type="submit" className="bg-foreground px-5 py-2.5 font-serif text-[15px] italic text-background hover:opacity-80">Save limits</button>
            <p role="status" className="text-[12px] text-muted">
              {sp.saved ? "저장했습니다." : sp.error === "daily" ? "하루 한도는 0~1000 사이 정수로 넣어 주세요." : sp.error === "budget" ? "월 예산은 0~1000달러 사이로 넣어 주세요." : ""}
            </p>
          </div>
        </form>
        <ul className="note mt-8 list-disc space-y-1.5 pl-4">
          <li>한도에 걸려도 레퍼런스 수집과 저장은 계속됩니다. 분석하지 못한 자료는 Pending으로 남았다가 한도가 풀리면 오래된 순서로 분석합니다.</li>
          <li>건수는 실제 AI 호출 기준이라, 다시 시도한 호출도 한 건으로 셉니다. 비용은 요금표로 어림한 값이라 실제 청구액과 조금 다를 수 있습니다.</li>
          <li>AI 제공사 콘솔(지금은 OpenAI)에서도 월 사용 한도를 따로 설정해 두세요. 제공사의 과금 주기는 이 앱의 초기화 시점과 다를 수 있습니다.</li>
        </ul>
      </section>

      <section aria-labelledby="display-title" className="lg:col-span-2">
        <h2 id="display-title" className="caption border-b border-foreground pb-2">태그 표시 · Tag Display</h2>
        <form action={saveDisplay} className="mt-5">
          <fieldset>
            <legend className="text-[13px]">Standard Tags와 층위·축 이름, Descriptive Tags를 어떤 언어로 보여 줄까요?</legend>
            <div className="mt-3 grid gap-3 sm:grid-cols-3">
              {TAG_DISPLAY_VALUES.map((v) => (
                <label key={v} className="cursor-pointer border border-line p-4 transition-colors hover:border-foreground has-[:checked]:border-foreground has-[:checked]:bg-surface">
                  <span className="flex items-center gap-2">
                    <input type="radio" name="display" value={v} defaultChecked={display === v} className="accent-black" />
                    <span className="font-serif text-lg">{TAG_DISPLAY_LABELS[v].title}</span>
                    {v === "both" && <span className="caption">기본</span>}
                  </span>
                  <span className="note mt-1 block">{TAG_DISPLAY_LABELS[v].note}</span>
                  {/* 미리보기: 실제 화면과 같은 위계 */}
                  <span aria-hidden className="mt-4 block border-t border-line pt-3">
                    <Bi label={layerLabel("perceptual", v)} className="caption text-foreground" subClassName="!text-[10px] tracking-normal normal-case" />
                    <span className="mt-2 flex flex-wrap gap-1.5">
                      {["perceptual.light.delivery.diffused", "physical.material.material_family.timber.oak"].map((id) => (
                        <span key={id} className="border border-line bg-paper px-2 py-1 text-[12px]">
                          <Bi label={tagLabel(id, v)} subClassName="text-[11px]" />
                        </span>
                      ))}
                    </span>
                  </span>
                </label>
              ))}
            </div>
          </fieldset>
          <div className="mt-4 flex items-center gap-4">
            <button type="submit" className="bg-foreground px-5 py-2.5 font-serif text-[15px] italic text-background hover:opacity-80">Save display</button>
            <p role="status" className="text-[12px] text-muted">{sp.display === "saved" ? "표시 방식을 저장했습니다." : sp.error === "display" ? "표시 방식을 다시 골라 주세요." : ""}</p>
          </div>
        </form>
        <p className="note mt-4">표시만 바뀝니다. 태그 ID와 영어 표준 이름은 그대로이고, 검색은 표시 방식과 관계없이 영어·한국어 모두 됩니다. 메모와 저장 이유는 적은 언어 그대로 저장·검색됩니다.</p>
      </section>
    </div>
  );
}

function Meter({ label, value, pct, note }: { label: string; value: string; pct: number; note: string }) {
  return (
    <div className="mt-5">
      <div className="flex items-baseline justify-between gap-4">
        <span className="text-[13px]">{label}</span>
        <span className="font-mono text-[13px] tabular-nums">{value}</span>
      </div>
      <div className="mt-2 h-1 bg-line" aria-hidden>
        <div className="h-1 bg-foreground" style={{ width: `${pct}%` }} />
      </div>
      <p className="note mt-1.5">{note}</p>
    </div>
  );
}

function Row({ k, v, strong }: { k: string; v: string; strong?: boolean }) {
  return (
    <div className="flex gap-4 border-b border-line pb-2">
      <dt className="w-20 shrink-0 text-muted">{k}</dt>
      <dd className={strong ? "text-foreground" : ""}>{v}</dd>
    </div>
  );
}
