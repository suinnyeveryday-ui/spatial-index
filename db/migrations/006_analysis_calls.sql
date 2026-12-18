-- AI 호출 기록 (PLAN 9번). 다시 시도한 호출도 한 건씩 남겨, 하루 건수와 월 비용을 실제 호출 기준으로 센다 (D-148)
create table if not exists analysis_calls (
  id bigserial primary key,
  job_id bigint references analysis_jobs (id) on delete set null,
  reference_id bigint,
  provider text not null,
  model text not null,
  called_at timestamptz not null default now(),
  input_tokens integer,
  output_tokens integer,
  cost_usd numeric(10, 6) not null default 0,
  ok boolean
);
create index if not exists analysis_calls_called_at_idx on analysis_calls (called_at);
