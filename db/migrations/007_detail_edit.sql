-- 상세 화면과 편집 (PLAN 10번)
-- save_reason: 저장 이유(선택). user_memo는 디자인 메모(선택)로 쓴다. 둘 다 AI에 보내지 않는다 (PRD 7번)
alter table reference_items add column if not exists save_reason text;
-- 사용자가 지운 AI 태그. 재분석해도 다시 붙지 않게 기억한다 (D-047 사용자 수정 우선)
create table if not exists reference_tag_exclusions (
  reference_id bigint not null references reference_items(id) on delete cascade,
  tag_id text not null,
  created_at timestamptz not null default now(),
  primary key (reference_id, tag_id)
);
create table if not exists descriptive_tag_exclusions (
  reference_id bigint not null references reference_items(id) on delete cascade,
  normalized text not null,
  created_at timestamptz not null default now(),
  primary key (reference_id, normalized)
);
-- force: 사용자가 재분석을 눌렀으면 입력이 같아도 다시 분석한다
alter table analysis_jobs add column if not exists force boolean not null default false;
