// 사용량 한도의 기간 계산 (PLAN 9번, D-072)
// 하루 한도는 매일 한국 시간 자정, 월 예산은 매월 1일 한국 시간 자정에 초기화한다.
// 한국 시간은 서머타임이 없어 늘 UTC+9이므로 고정 시차로 계산한다. (외부 AI 제공사의 과금 주기와는 따로 센다)

const KST_OFFSET_MS = 9 * 60 * 60 * 1000;

export type PeriodBounds = { dayStart: Date; nextDay: Date; monthStart: Date; nextMonth: Date };

/** now가 속한 한국 시간의 하루와 한 달의 시작·끝(다음 시작) 시각 */
export function periodBounds(now: Date): PeriodBounds {
  const k = new Date(now.getTime() + KST_OFFSET_MS); // 한국 시간의 벽시계를 UTC 필드로 읽는다
  const y = k.getUTCFullYear();
  const m = k.getUTCMonth();
  const d = k.getUTCDate();
  const at = (yy: number, mm: number, dd: number) => new Date(Date.UTC(yy, mm, dd) - KST_OFFSET_MS);
  return { dayStart: at(y, m, d), nextDay: at(y, m, d + 1), monthStart: at(y, m, 1), nextMonth: at(y, m + 1, 1) };
}

export type LimitSettings = { dailyLimit: number; monthlyBudget: number };
export type LimitUsage = { today: number; spent: number };

export type LimitState =
  | { blocked: false }
  | { blocked: true; kind: "daily" | "monthly"; reason: string; resumesAt: Date };

/** 한도에 걸렸는가. 하루 건수는 실제 AI 호출 수, 월 예산은 어림 비용 합계로 본다 */
export function evaluateLimits(s: LimitSettings, u: LimitUsage, bounds: PeriodBounds): LimitState {
  if (u.spent >= s.monthlyBudget)
    return { blocked: true, kind: "monthly", reason: `이번 달 분석 예산($${s.monthlyBudget})에 도달했습니다.`, resumesAt: bounds.nextMonth };
  if (u.today >= s.dailyLimit)
    return { blocked: true, kind: "daily", reason: `오늘 분석 한도(${s.dailyLimit}건)에 도달했습니다.`, resumesAt: bounds.nextDay };
  return { blocked: false };
}

/** "12월 19일 0시"처럼 한국 시간으로 보여 준다 */
export function kstLabel(date: Date): string {
  const k = new Date(date.getTime() + KST_OFFSET_MS);
  return `${k.getUTCMonth() + 1}월 ${k.getUTCDate()}일 0시`;
}
