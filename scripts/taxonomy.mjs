// 분류 체계 명령 (PLAN 3번)
//   npm run taxonomy:build  TAXONOMY.md → lib/taxonomy/taxonomy.json (앱이 읽는 목록)
//   npm run taxonomy:seed   목록을 데이터베이스에 넣는다. 같은 ID는 이름만 고치고, 문서에서 빠진 태그는 지우지 않는다
//   npm run taxonomy:check  TAXONOMY.md · taxonomy.json · 데이터베이스의 개수를 층위·속성별로 비교해 출력한다
import { readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { neon } from "@neondatabase/serverless";
import { parseTaxonomy, summarize } from "../lib/taxonomy/parse-taxonomy.mjs";

const root = path.join(import.meta.dirname, "..");
const jsonPath = path.join(root, "lib", "taxonomy", "taxonomy.json");
const command = process.argv[2];

const fromDoc = parseTaxonomy(await readFile(path.join(root, "TAXONOMY.md"), "utf8"));

function db() {
  if (!process.env.DATABASE_URL) {
    console.error("DATABASE_URL 환경 변수가 없습니다. .env를 확인하세요.");
    process.exit(1);
  }
  return neon(process.env.DATABASE_URL);
}

if (command === "build") {
  await writeFile(jsonPath, JSON.stringify(fromDoc, null, 1) + "\n");
  const s = summarize(fromDoc);
  console.log(`taxonomy.json 생성 (${s.version}): 축 ${s.axes}개, 태그 ${s.tags}개, 하위 태그 ${s.subTags}개`);
} else if (command === "seed") {
  const sql = db();
  const t = fromDoc;
  const q = [];
  for (const l of t.layers) {
    q.push(sql`insert into taxonomy_layers (id, name, label_ko, sort) values (${l.id}, ${l.name}, ${l.labelKo}, ${l.sort})
      on conflict (id) do update set name = excluded.name, label_ko = excluded.label_ko, sort = excluded.sort`);
  }
  for (const a of t.attributes) {
    q.push(sql`insert into taxonomy_attributes (id, layer_id, name, label_ko, scope, ref_type, sort)
      values (${a.id}, ${a.layerId}, ${a.name}, ${a.labelKo}, ${a.scope}, ${a.refType}, ${a.sort})
      on conflict (id) do update set name = excluded.name, label_ko = excluded.label_ko, sort = excluded.sort`);
  }
  for (const x of t.axes) {
    q.push(sql`insert into taxonomy_axes (id, attribute_id, name, label_ko, evidence, selection, max_count, has_mix_tag, sort)
      values (${x.id}, ${x.attributeId}, ${x.name}, ${x.labelKo}, ${x.evidence}, ${x.selection}, ${x.maxCount}, ${x.hasMixTag}, ${x.sort})
      on conflict (id) do update set name = excluded.name, label_ko = excluded.label_ko, evidence = excluded.evidence, selection = excluded.selection,
        max_count = excluded.max_count, has_mix_tag = excluded.has_mix_tag, sort = excluded.sort`);
  }
  // 상위 태그가 먼저 들어가야 하므로 상위 → 하위 순서로 넣는다
  for (const tag of [...t.tags].sort((a, b) => Number(!!a.parentId) - Number(!!b.parentId))) {
    q.push(sql`insert into tags (id, axis_id, parent_id, name, label_ko, evidence, added_version, sort)
      values (${tag.id}, ${tag.axisId}, ${tag.parentId}, ${tag.name}, ${tag.labelKo}, ${tag.evidence}, ${t.version}, ${tag.sort})
      on conflict (id) do update set name = excluded.name, label_ko = excluded.label_ko, evidence = excluded.evidence, sort = excluded.sort`);
    for (const term of tag.synonymsKo) {
      q.push(sql`insert into tag_synonyms (tag_id, term, lang) values (${tag.id}, ${term}, 'ko') on conflict (tag_id, term) do nothing`);
    }
  }
  for (const a of t.applicability) {
    q.push(sql`insert into type_applicability (attribute_id, ref_type, level) values (${a.attributeId}, ${a.refType}, ${a.level})
      on conflict (attribute_id, ref_type) do update set level = excluded.level`);
  }
  for (const d of t.sensoryDimensions) {
    q.push(sql`insert into sensory_dimensions (id, name, criteria, sort) values (${d.id}, ${d.name}, ${JSON.stringify(d.criteria)}, ${d.sort})
      on conflict (id) do update set name = excluded.name, criteria = excluded.criteria, sort = excluded.sort`);
  }
  q.push(sql`update settings set taxonomy_version = ${t.version}, updated_at = now() where id = 1`);
  await sql.transaction(q);
  console.log(`데이터베이스에 넣음 (${t.version}): 문장 ${q.length}개`);
} else if (command === "check") {
  const sql = db();
  const fromJson = JSON.parse(await readFile(jsonPath, "utf8"));
  const doc = summarize(fromDoc);
  const json = summarize(fromJson);

  const rows = await sql`
    select l.id as layer, a.id as attribute, count(t.id)::int as n
    from taxonomy_attributes a
    join taxonomy_layers l on l.id = a.layer_id
    left join taxonomy_axes x on x.attribute_id = a.id
    left join tags t on t.axis_id = x.id and t.status = 'active'
    group by l.id, a.id`;
  const [counts] = await sql`select
    (select count(*)::int from taxonomy_axes) as axes,
    (select count(*)::int from tags where parent_id is null and status = 'active') as tags,
    (select count(*)::int from tags where parent_id is not null and status = 'active') as sub_tags,
    (select count(*)::int from type_applicability) as applicability,
    (select taxonomy_version from settings where id = 1) as version`;
  const dbByLayer = {};
  const dbByAttr = {};
  for (const r of rows) {
    dbByLayer[r.layer] = (dbByLayer[r.layer] ?? 0) + r.n;
    dbByAttr[r.attribute] = r.n;
  }

  let ok = true;
  const line = (label, a, b, c) => {
    const same = a === b && b === c;
    if (!same) ok = false;
    console.log(`${same ? "  " : "✗ "}${label.padEnd(34)} ${String(a).padStart(4)} ${String(b).padStart(5)} ${String(c).padStart(4)}`);
  };
  console.log(`  ${"".padEnd(34)} 문서 json   DB`);
  line("버전", doc.version, json.version, counts.version);
  line("하위 분류 축", doc.axes, json.axes, counts.axes);
  line("태그", doc.tags, json.tags, counts.tags);
  line("하위 태그", doc.subTags, json.subTags, counts.sub_tags);
  line("유형별 적용 범위", fromDoc.applicability.length, fromJson.applicability.length, counts.applicability);
  console.log("  ── 층위별 (태그+하위 태그)");
  for (const l of fromDoc.layers) line(l.name, doc.byLayer[l.id], json.byLayer[l.id], dbByLayer[l.id] ?? 0);
  console.log("  ── 속성별");
  for (const a of fromDoc.attributes) line(a.id, doc.byAttribute[a.id], json.byAttribute[a.id], dbByAttr[a.id] ?? 0);
  console.log(ok ? "\n일치: TAXONOMY.md와 같습니다." : "\n불일치가 있습니다. taxonomy:build와 taxonomy:seed를 다시 실행하세요.");
  process.exit(ok ? 0 : 1);
} else {
  console.error("사용법: node scripts/taxonomy.mjs build | seed | check");
  process.exit(1);
}
