-- 서비스 전체의 수집 요청량 제한용 기록 (PRD 7번 「서비스 전체의 요청량을 제한한다」)
-- URL 자체는 남기지 않고 시각만 남긴다.
create table if not exists collect_requests (
  id bigint generated always as identity primary key,
  at timestamptz not null default now()
);
create index if not exists collect_requests_at_idx on collect_requests (at);
