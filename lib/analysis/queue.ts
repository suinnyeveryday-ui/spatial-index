import "server-only";
import { getSql } from "@/lib/db";
import { TAXONOMY } from "@/lib/taxonomy";
import { analysisProvider } from "./model";
import { runJob, type JobRow } from "./run";

// 분석 줄 세우기와 처리 (PLAN 8번, D-045·D-102)
// - 저장 직후 after()로 바로 처리하고, 남은 것은 앱을 열 때 오래된 순서로 이어서 처리한다
// - Analyze Now(PLAN 10번)를 누른 자료는 priority로 먼저 처리한다
// - 같은 작업을 두 곳에서 동시에 잡지 않도록 "for update skip locked"로 하나씩 가져간다
// - 하루 분석 건수와 월 예산을 넘으면 분석만 멈춘다. 수집·저장은 계속된다 (PRD 7번. 한도 화면은 PLAN 9번)

export function analysisEnabled(): boolean {
  return analysisProvider() !== null;
}

function sqlOrThrow() {
  const sql = getSql();
  if (!sql) throw new Error("DATABASE_URL 환경 변수가 없습니다.");
  return sql;
}

/** 분석 대기(Pending)인데 줄에 없는 레퍼런스를 줄에 세운다 */
export async function enqueuePending(): Promise<void> {
  await sqlOrThrow()`
    insert into analysis_jobs (reference_id, scope, taxonomy_version)
    select r.id, case when r.image_url is null then 'metadata_only' else 'image_metadata' end, ${TAXONOMY.version}
    from reference_items r
    where r.analysis_status = 'pending'
      and not exists (select 1 from analysis_jobs j where j.reference_id = r.id and j.status in ('queued', 'running'))`;
}

export type LimitState = { blocked: false } | { blocked: true; reason: string };

/** 오늘(한국 시간)과 이번 달 사용량이 한도 안인가 */
export async function checkLimits(): Promise<LimitState> {
  const [row] = await sqlOrThrow()`
    with s as (select daily_analysis_limit, monthly_budget_usd, timezone from settings where id = 1)
    select s.daily_analysis_limit as daily_limit, s.monthly_budget_usd as budget,
      (select count(*)::int from analysis_jobs j
        where j.model is not null and j.started_at is not null
          and (j.started_at at time zone s.timezone)::date = (now() at time zone s.timezone)::date) as today,
      (select coalesce(sum(cost_usd), 0) from analysis_jobs j
        where date_trunc('month', j.started_at at time zone s.timezone) = date_trunc('month', now() at time zone s.timezone)) as spent
    from s`;
  if (!row) return { blocked: false };
  if (Number(row.today) >= Number(row.daily_limit)) return { blocked: true, reason: `오늘 분석 한도(${row.daily_limit}건)에 도달했습니다.` };
  if (Number(row.spent) >= Number(row.budget)) return { blocked: true, reason: `이번 달 분석 예산($${row.budget})에 도달했습니다.` };
  return { blocked: false };
}

/** 가장 먼저 처리할 작업 하나를 잡는다. 3분 넘게 멈춘 작업은 다시 잡는다 */
async function claimJob(): Promise<JobRow | null> {
  const [row] = await sqlOrThrow()`
    update analysis_jobs set status = 'running', started_at = now(), attempts = attempts + 1
    where id = (
      select id from analysis_jobs
      where status = 'queued' or (status = 'running' and started_at < now() - interval '3 minutes')
      order by priority desc, created_at asc, id asc
      limit 1 for update skip locked)
    returning id, reference_id, attempts`;
  return row ? { id: Number(row.id), reference_id: row.reference_id === null ? null : Number(row.reference_id), attempts: Number(row.attempts) } : null;
}

/**
 * 줄에 선 작업을 차례로 처리한다. 응답을 보낸 뒤 after() 안에서 부른다.
 * 한 번에 너무 오래 붙잡지 않도록 개수와 시간을 제한한다.
 */
export async function processQueue({ maxJobs = 3, budgetMs = 60_000 } = {}): Promise<{ processed: number; stopped?: string }> {
  if (!analysisEnabled()) return { processed: 0, stopped: "AI 키 없음" };
  const started = Date.now();
  await enqueuePending();
  let processed = 0;
  while (processed < maxJobs && Date.now() - started < budgetMs) {
    const limits = await checkLimits();
    if (limits.blocked) return { processed, stopped: limits.reason };
    const job = await claimJob();
    if (!job) break;
    try {
      await runJob(job);
    } catch {
      // 예상하지 못한 오류: 다음 차례에 다시 잡도록 되돌려 둔다
      await sqlOrThrow()`update analysis_jobs set status = 'queued', started_at = null, error = '처리 중 오류' where id = ${job.id} and status = 'running'`;
    }
    processed++;
  }
  return { processed };
}

/** 라이브러리 화면에 보여 줄 분석 상황 */
export async function queueStatus(): Promise<{ waiting: number; limit: LimitState }> {
  const [row] = await sqlOrThrow()`select count(*)::int as n from reference_items where analysis_status = 'pending'`;
  return { waiting: Number(row.n), limit: await checkLimits() };
}
