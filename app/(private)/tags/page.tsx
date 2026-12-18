import { Suspense } from "react";
import type { Metadata } from "next";
import { connection } from "next/server";
import { requireSession } from "@/lib/auth/session";
import { getSql } from "@/lib/db";

export const metadata: Metadata = { title: "Tags · Spatial Index" };

type Row = {
  layer_id: string;
  layer_name: string;
  attribute_id: string;
  attribute_name: string;
  ref_type: string | null;
  axis_id: string;
  axis_name: string;
  evidence: string[];
  selection: string;
  max_count: number;
  tag_id: string;
  tag_name: string;
  label_ko: string | null;
  parent_id: string | null;
};

// 태그 색인: 데이터베이스에 들어간 분류 체계를 층위 → 속성 → 축 → 태그 순서로 보여 준다. (PLAN 3번 확인 화면)
// 영어 태그명, 한국어 검색어, 태그 ID로 찾을 수 있다.
export default function TagsPage({ searchParams }: PageProps<"/tags">) {
  return (
    <Suspense fallback={<p className="note px-6 py-10 sm:px-10">Loading…</p>}>
      <TagIndex searchParams={searchParams} />
    </Suspense>
  );
}

async function TagIndex({ searchParams }: { searchParams: PageProps<"/tags">["searchParams"] }) {
  await requireSession();
  await connection();
  const raw = (await searchParams).q;
  const q = (Array.isArray(raw) ? raw[0] : raw)?.trim() ?? "";

  const sql = getSql();
  if (!sql) return <p className="px-6 py-10 text-sm sm:px-10">DATABASE_URL이 없어 태그를 불러올 수 없습니다.</p>;
  const [version] = (await sql`select taxonomy_version from settings where id = 1`) as { taxonomy_version: string }[];
  const rows = (await sql`
    select l.id as layer_id, l.name as layer_name, a.id as attribute_id, a.name as attribute_name, a.ref_type,
           x.id as axis_id, x.name as axis_name, x.evidence, x.selection, x.max_count,
           t.id as tag_id, t.name as tag_name, t.label_ko, t.parent_id
    from tags t
    join taxonomy_axes x on x.id = t.axis_id
    join taxonomy_attributes a on a.id = x.attribute_id
    join taxonomy_layers l on l.id = a.layer_id
    where t.status = 'active'
      and (${q} = '' or t.name ilike ${"%" + q + "%"} or t.label_ko ilike ${"%" + q + "%"} or t.id ilike ${"%" + q + "%"}
           or exists (select 1 from tag_synonyms s where s.tag_id = t.id and s.term ilike ${"%" + q + "%"}))
    order by l.sort, a.sort, x.sort, t.sort`) as Row[];

  // 층위 → 속성 → 축으로 묶는다
  const layers = new Map<string, { name: string; count: number; attributes: Map<string, { name: string; refType: string | null; axes: Map<string, { row: Row; tags: Row[] }> }> }>();
  for (const r of rows) {
    if (!layers.has(r.layer_id)) layers.set(r.layer_id, { name: r.layer_name, count: 0, attributes: new Map() });
    const layer = layers.get(r.layer_id)!;
    layer.count++;
    if (!layer.attributes.has(r.attribute_id)) layer.attributes.set(r.attribute_id, { name: r.attribute_name, refType: r.ref_type, axes: new Map() });
    const attr = layer.attributes.get(r.attribute_id)!;
    if (!attr.axes.has(r.axis_id)) attr.axes.set(r.axis_id, { row: r, tags: [] });
    attr.axes.get(r.axis_id)!.tags.push(r);
  }

  return (
    <main className="grid flex-1 grid-cols-1 md:grid-cols-[220px_1fr]">
      <aside className="border-line px-6 py-8 sm:px-10 md:sticky md:top-0 md:self-start md:border-r md:px-8" aria-label="층위">
        <p className="caption">Layers</p>
        <ul className="mt-5">
          {[...layers].map(([id, l], i) => (
            <li key={id}>
              <a href={`#${id}`} className="flex items-baseline justify-between border-b border-line py-3 hover:opacity-60">
                <span className="font-serif text-lg">{l.name}</span>
                <span className="font-mono text-[10px] text-muted">
                  {String(i + 1).padStart(2, "0")} · {l.count}
                </span>
              </a>
            </li>
          ))}
        </ul>
        <p className="note mt-6">
          Taxonomy {version?.taxonomy_version} · 태그 {rows.length}개
        </p>
      </aside>

      <section className="min-w-0 px-6 py-8 sm:px-10">
        <div className="flex flex-wrap items-end justify-between gap-6 border-b border-line pb-6">
          <div>
            <p className="note text-foreground">Standard Tags</p>
            <h1 className="mt-2 font-serif text-5xl font-light">Tag Index</h1>
          </div>
          <form className="flex w-full max-w-xs items-center gap-3 border-b border-foreground/40 sm:w-auto" role="search">
            <input
              name="q"
              defaultValue={q}
              placeholder="태그 찾기 (예: 확산광, oak)"
              aria-label="태그 찾기"
              className="w-full bg-transparent py-2 text-sm outline-none placeholder:text-muted"
            />
            <button type="submit" className="font-serif text-sm italic">
              Search
            </button>
          </form>
        </div>

        {rows.length === 0 && <p className="mt-10 text-sm">‘{q}’에 맞는 태그가 없습니다.</p>}

        {[...layers].map(([layerId, layer]) => (
          <div key={layerId} id={layerId} className="scroll-mt-6">
            <h2 className="mt-12 font-serif text-3xl font-light">{layer.name}</h2>
            {[...layer.attributes].map(([attrId, attr]) => (
              <div key={attrId} className="mt-6 border-t border-foreground pt-4">
                <p className="flex items-baseline gap-3">
                  <span className="font-serif text-xl">{attr.name}</span>
                  {attr.refType && <span className="caption">{attr.refType} only</span>}
                </p>
                <dl className="mt-2 divide-y divide-line">
                  {[...attr.axes].map(([axisId, { row, tags }]) => (
                    <div key={axisId} className="grid gap-2 py-3 md:grid-cols-[200px_1fr]">
                      <dt>
                        <span className="block text-sm">{row.axis_name}</span>
                        <span className="caption">
                          {row.evidence.join(" / ")} · {row.selection === "single" ? "단일" : `복수 ${row.max_count}`}
                        </span>
                      </dt>
                      <dd className="flex flex-wrap gap-1.5">
                        {tags.map((t) => (
                          <span
                            key={t.tag_id}
                            title={t.tag_id}
                            className={`border px-2 py-1 text-[13px] ${t.parent_id ? "border-dashed border-line text-muted" : "border-line"}`}
                          >
                            {t.parent_id && "↳ "}
                            {t.tag_name}
                            <span className="ml-1.5 text-[11px] text-muted">{t.label_ko}</span>
                          </span>
                        ))}
                      </dd>
                    </div>
                  ))}
                </dl>
              </div>
            ))}
          </div>
        ))}
      </section>
    </main>
  );
}
