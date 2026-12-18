import "server-only";
import { getSql } from "@/lib/db";
import { evaluateLimits, periodBounds, type LimitState } from "./limits";

// 사용량 기록과 한도 확인 (PLAN 9번). 한도는 서버에서만 센다.
// AI를 부르기 직전에 "한 건 예약"을 하고, 예약이 되면 부른다. 동시에 여러 분석이 돌아도 한도를 넘지 않게
// 잠금(advisory lock)을 잡은 채 세고 기록한다. 예산은 호출 뒤에야 비용을 알 수 있어 마지막 한 건만큼 넘을 수 있다.

const LIMIT_LOCK = 920_001;

function sqlOrThrow() {
  const sql = getSql();
  if (!sql) throw new Error("DATABASE_URL 환경 변수가 없습니다.");
  return sql;
}

export type UsageSummary = {
  dailyLimit: number;
  monthlyBudget: number;
  today: number;
  spent: number;
  limit: LimitState;
};

export async function usageSummary(now = new Date()): Promise<UsageSummary> {
  const b = periodBounds(now);
  const [row] = await sqlOrThrow()`
    select s.daily_analysis_limit as daily_limit, s.monthly_budget_usd as budget,
      (select count(*)::int from analysis_calls where called_at >= ${b.dayStart} and called_at < ${b.nextDay}) as today,
      (select coalesce(sum(cost_usd), 0) from analysis_calls where called_at >= ${b.monthStart} and called_at < ${b.nextMonth}) as spent
    from settings s where s.id = 1`;
  const settings = { dailyLimit: Number(row?.daily_limit ?? 50), monthlyBudget: Number(row?.budget ?? 10) };
  const usage = { today: Number(row?.today ?? 0), spent: Number(row?.spent ?? 0) };
  return { ...settings, ...usage, limit: evaluateLimits(settings, usage, b) };
}

/** 한도 안이면 호출 한 건을 기록하고 그 번호를 돌려준다. 한도에 걸리면 null */
export async function reserveCall(job: { id: number; referenceId: number | null }, provider: string, model: string): Promise<number | null> {
  const sql = sqlOrThrow();
  const b = periodBounds(new Date());
  const results = await sql.transaction([
    sql`select pg_advisory_xact_lock(${LIMIT_LOCK})`,
    sql`insert into analysis_calls (job_id, reference_id, provider, model)
        select ${job.id}, ${job.referenceId}, ${provider}, ${model}
        from settings s
        where s.id = 1
          and (select count(*) from analysis_calls where called_at >= ${b.dayStart} and called_at < ${b.nextDay}) < s.daily_analysis_limit
          and (select coalesce(sum(cost_usd), 0) from analysis_calls where called_at >= ${b.monthStart} and called_at < ${b.nextMonth}) < s.monthly_budget_usd
        returning id`,
  ]);
  const row = (results[1] as { id: string }[])[0];
  return row ? Number(row.id) : null;
}

/** 호출 결과(토큰·비용)를 기록한다 */
export async function finishCall(callId: number, r: { ok: boolean; input?: number; output?: number; cost?: number }) {
  await sqlOrThrow()`update analysis_calls set ok = ${r.ok}, input_tokens = ${r.input ?? null}, output_tokens = ${r.output ?? null},
                      cost_usd = ${r.cost ?? 0} where id = ${callId}`;
}

/** 설정 화면에서 한도를 바꾼다. 값 범위는 호출하는 쪽에서 검사한다 */
export async function updateLimits(dailyLimit: number, monthlyBudget: number) {
  await sqlOrThrow()`update settings set daily_analysis_limit = ${dailyLimit}, monthly_budget_usd = ${monthlyBudget}, updated_at = now() where id = 1`;
}
