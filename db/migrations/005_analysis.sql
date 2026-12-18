-- AI 분석 보완 (PLAN 8번)
-- primary_type_by: 유형을 사용자가 직접 정했으면 'user'. 재분석이 사용자 유형을 덮어쓰지 않게 한다 (D-047)
alter table reference_items add column if not exists primary_type_by text not null default 'ai'
  check (primary_type_by in ('ai', 'user'));
-- input_signature: 이미지 해시·입력 메타데이터·Taxonomy·프롬프트·모델을 묶은 지문. 같으면 다시 분석하지 않는다 (D-046)
alter table analysis_jobs add column if not exists input_signature text;
-- violations: 코드 검사에서 걸러낸 규칙 위반 목록
alter table analysis_jobs add column if not exists violations jsonb;
create index if not exists analysis_jobs_reference_idx on analysis_jobs (reference_id, status);
