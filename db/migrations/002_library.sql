-- PLAN 3번: 레퍼런스와 분류 체계를 담는 표 (PRD 8번 데이터 구조, TAXONOMY.md 11장)
-- 태그는 이름이 아니라 바뀌지 않는 ID로 연결하고, 지우지 않고 상태만 바꾼다.

-- ── 분류 체계 ─────────────────────────────────────────────
create table if not exists taxonomy_layers (
  id text primary key,
  name text not null,
  sort integer not null default 0
);

create table if not exists taxonomy_attributes (
  id text primary key,
  layer_id text not null references taxonomy_layers(id),
  name text not null,
  scope text not null check (scope in ('common', 'type')),
  ref_type text check (ref_type in ('space', 'material', 'graphic', 'object', 'archive', 'concept')),
  sort integer not null default 0
);

create table if not exists taxonomy_axes (
  id text primary key,
  attribute_id text not null references taxonomy_attributes(id),
  name text not null,
  evidence text[] not null,
  selection text not null check (selection in ('single', 'multi')),
  max_count integer not null check (max_count >= 1),
  has_mix_tag boolean not null default false,
  sort integer not null default 0
);

create table if not exists tags (
  id text primary key,
  axis_id text not null references taxonomy_axes(id),
  parent_id text references tags(id),
  name text not null,
  label_ko text,
  evidence text[] not null,
  status text not null default 'active' check (status in ('active', 'deprecated', 'merged')),
  merged_into text references tags(id),
  added_version text not null,
  sort integer not null default 0
);
create index if not exists tags_axis_idx on tags (axis_id);

create table if not exists tag_synonyms (
  id bigint generated always as identity primary key,
  tag_id text not null references tags(id),
  term text not null,
  lang text not null check (lang in ('ko', 'en')),
  unique (tag_id, term)
);
create index if not exists tag_synonyms_term_idx on tag_synonyms (lower(term));

create table if not exists type_applicability (
  attribute_id text not null references taxonomy_attributes(id),
  ref_type text not null check (ref_type in ('space', 'material', 'graphic', 'object', 'archive', 'concept')),
  level text not null check (level in ('always', 'if_visible', 'none')),
  primary key (attribute_id, ref_type)
);

create table if not exists sensory_dimensions (
  id text primary key,
  name text not null,
  criteria jsonb not null,
  sort integer not null default 0
);

-- ── 레퍼런스 ──────────────────────────────────────────────
-- id가 화면에 보이는 고유 번호(No. 001)다. 지워도 번호를 다시 쓰지 않는다.
create table if not exists reference_items (
  id bigint generated always as identity primary key,
  title text,
  description text,
  source_platform text,
  page_url text not null,
  image_url text,
  uploader text,
  original_author text,
  license text,
  storage_mode text not null default 'url_reference' check (storage_mode in ('url_reference', 'stored_copy')),
  image_access text not null default 'unknown' check (image_access in ('ok', 'unavailable', 'unknown')),
  image_hash text,
  image_width integer,
  image_height integer,
  collect_status text not null check (collect_status in ('complete', 'partial', 'link_only')),
  collect_note text,
  analysis_status text not null default 'pending'
    check (analysis_status in ('pending', 'indexed', 'metadata_only', 'not_analyzed', 'needs_review')),
  needs_review_reason text,
  review_status text not null default 'unreviewed' check (review_status in ('unreviewed', 'reviewed')),
  primary_type text check (primary_type in ('space', 'material', 'graphic', 'object', 'archive', 'concept')),
  user_memo text,
  user_edited_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
-- 같은 이미지는 한 번만 저장한다 (PRD Must 1 중복 판정). 이미지 없는 링크는 같은 페이지를 한 번만 저장한다.
create unique index if not exists reference_items_image_url_key on reference_items (image_url) where image_url is not null;
create unique index if not exists reference_items_image_hash_key on reference_items (image_hash) where image_hash is not null;
create unique index if not exists reference_items_link_only_key on reference_items (page_url) where image_url is null;
create index if not exists reference_items_created_idx on reference_items (created_at desc);

create table if not exists reference_sources (
  id bigint generated always as identity primary key,
  reference_id bigint not null references reference_items(id) on delete cascade,
  source_platform text,
  page_url text not null,
  image_url text,
  uploader text,
  created_at timestamptz not null default now(),
  unique (reference_id, page_url)
);

create table if not exists reference_secondary_types (
  reference_id bigint not null references reference_items(id) on delete cascade,
  ref_type text not null check (ref_type in ('space', 'material', 'graphic', 'object', 'archive', 'concept')),
  primary key (reference_id, ref_type)
);

create table if not exists reference_tags (
  reference_id bigint not null references reference_items(id) on delete cascade,
  tag_id text not null references tags(id),
  role text not null default 'primary' check (role in ('primary', 'secondary')),
  evidence text not null check (evidence in ('visual', 'interpretive', 'metadata')),
  evidence_quote text,
  created_by text not null check (created_by in ('ai', 'user')),
  taxonomy_version text not null,
  created_at timestamptz not null default now(),
  primary key (reference_id, tag_id)
);
create index if not exists reference_tags_tag_idx on reference_tags (tag_id);

create table if not exists descriptive_tags (
  id bigint generated always as identity primary key,
  reference_id bigint not null references reference_items(id) on delete cascade,
  phrase text not null,
  normalized text not null,
  created_by text not null check (created_by in ('ai', 'user')),
  created_at timestamptz not null default now(),
  unique (reference_id, normalized)
);

create table if not exists credit_entities (
  id bigint generated always as identity primary key,
  name text not null,
  kind text not null check (kind in ('architect', 'designer', 'brand', 'photographer', 'place', 'other')),
  aliases text[] not null default '{}',
  created_at timestamptz not null default now()
);

create table if not exists reference_credits (
  reference_id bigint not null references reference_items(id) on delete cascade,
  entity_id bigint not null references credit_entities(id),
  role text not null check (role in ('architect', 'designer', 'brand', 'photographer', 'place', 'other')),
  evidence_quote text,
  primary key (reference_id, entity_id, role)
);

create table if not exists sensory_scores (
  reference_id bigint not null references reference_items(id) on delete cascade,
  dimension_id text not null references sensory_dimensions(id),
  score smallint check (score between 1 and 5),
  state text not null check (state in ('scored', 'unknown', 'na')),
  rated_by text not null check (rated_by in ('ai', 'user')),
  model text,
  prompt_version text,
  taxonomy_version text not null,
  primary key (reference_id, dimension_id)
);

-- 분석 기록. 레퍼런스를 지워도 사용량 계산을 위해 기록은 남긴다(연결만 끊는다).
create table if not exists analysis_jobs (
  id bigint generated always as identity primary key,
  reference_id bigint references reference_items(id) on delete set null,
  status text not null default 'queued' check (status in ('queued', 'running', 'succeeded', 'failed', 'discarded')),
  scope text not null check (scope in ('image_metadata', 'metadata_only')),
  priority boolean not null default false,
  attempts integer not null default 0,
  image_hash text,
  input_metadata jsonb,
  taxonomy_version text not null,
  model text,
  prompt_version text,
  input_tokens integer,
  output_tokens integer,
  cost_usd numeric(10, 6),
  error text,
  raw_result jsonb,
  created_at timestamptz not null default now(),
  started_at timestamptz,
  finished_at timestamptz
);
create index if not exists analysis_jobs_queue_idx on analysis_jobs (status, priority desc, created_at);

-- 단일 설정 (PRD 7번 사용량 한도). 한도 초기화 기준은 한국 시간.
create table if not exists settings (
  id smallint primary key default 1 check (id = 1),
  daily_analysis_limit integer not null default 50,
  monthly_budget_usd numeric(10, 2) not null default 10,
  timezone text not null default 'Asia/Seoul',
  taxonomy_version text not null default 'v0.1',
  updated_at timestamptz not null default now()
);
insert into settings (id) values (1) on conflict (id) do nothing;
