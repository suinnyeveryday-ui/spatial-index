-- PLAN 11번: 한·영 표시와 검색 (TAXONOMY.md 2.4장)
-- 태그 ID와 영어 이름은 그대로 두고, 층위·속성·축에 한국어 표시명만 더한다 (npm run taxonomy:seed로 채움)
alter table taxonomy_layers add column if not exists label_ko text;
alter table taxonomy_attributes add column if not exists label_ko text;
alter table taxonomy_axes add column if not exists label_ko text;

-- 태그 표시 방식: en(English) / ko(한국어) / both(한·영 병기, 기본)
alter table settings add column if not exists tag_display text not null default 'both'
  check (tag_display in ('en', 'ko', 'both'));

-- Descriptive Tags: 원문(phrase)과 그 언어(lang), 다른 언어 번역(translation)을 한 줄에 둔다.
-- 번역을 별도 태그로 등록하지 않는다. 기존 문구는 한글이 있으면 ko, 아니면 en으로 본다.
alter table descriptive_tags add column if not exists lang text not null default 'en' check (lang in ('en', 'ko'));
alter table descriptive_tags add column if not exists translation text;
update descriptive_tags set lang = 'ko' where phrase ~ '[가-힣]' and lang = 'en';
