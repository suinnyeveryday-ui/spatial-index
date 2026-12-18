-- 한 레퍼런스에 대기·진행 중인 분석 작업은 하나만 둔다.
-- 저장 직후와 화면 열기가 동시에 줄을 세우면 같은 자료를 두 번 분석(비용 2배)하던 문제를 막는다 (D-156)
create unique index if not exists analysis_jobs_one_open_idx on analysis_jobs (reference_id)
  where status in ('queued', 'running');
