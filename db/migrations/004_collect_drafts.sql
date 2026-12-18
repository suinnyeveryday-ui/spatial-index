-- 이미지 선택 화면을 띄우는 동안 페이지 정보와 후보 목록을 잠깐 보관한다 (PLAN 5번)
-- 브라우저가 보낸 값을 믿지 않고, 사용자가 고른 이미지가 실제 후보였는지 서버에서 다시 확인하기 위해서다.
-- 저장하거나 하루가 지나면 지운다.
create table if not exists collect_drafts (
  id uuid primary key default gen_random_uuid(),
  data jsonb not null,
  created_at timestamptz not null default now()
);
create index if not exists collect_drafts_created_idx on collect_drafts (created_at);
