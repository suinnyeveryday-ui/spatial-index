-- 로그인 잠금 상태 (PRD 7번: 5회 연속 실패 시 15분 잠금)
-- 관리자가 한 명이라 행도 하나(id = 1)만 둔다.
create table if not exists auth_state (
  id smallint primary key default 1 check (id = 1),
  failed_count integer not null default 0,
  locked_until timestamptz,
  updated_at timestamptz not null default now()
);

insert into auth_state (id) values (1) on conflict (id) do nothing;
