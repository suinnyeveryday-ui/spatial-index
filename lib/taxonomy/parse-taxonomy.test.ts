import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { parseTaxonomy, summarize } from "./parse-taxonomy.mjs";

const root = path.resolve(import.meta.dirname, "..", "..");
const taxonomy = parseTaxonomy(readFileSync(path.join(root, "TAXONOMY.md"), "utf8"));
const ids = new Set(taxonomy.tags.map((t) => t.id));

describe("분류 체계 읽기", () => {
  it("TAXONOMY.md 2.2장의 ID 예시가 그대로 만들어진다", () => {
    expect(ids.has("perceptual.light.delivery.diffused")).toBe(true);
    expect(ids.has("physical.material.material_family.stone.marble")).toBe(true);
    expect(ids.has("space.spatial_configuration.plan_type.open_plan")).toBe(true);
  });

  it("4개 층위가 있고, 모든 태그에 한국어 검색어가 있다", () => {
    expect(taxonomy.layers.map((l) => l.id)).toEqual(["physical", "perceptual", "experiential", "contextual"]);
    expect(taxonomy.tags.every((t) => t.labelKo)).toBe(true);
  });

  it("축의 선택 규칙과 근거를 문서대로 읽는다", () => {
    const axis = (id: string) => taxonomy.axes.find((a) => a.id === id)!;
    expect(axis("perceptual.light.delivery")).toMatchObject({ selection: "multi", maxCount: 2, evidence: ["visual"] });
    expect(axis("perceptual.light.source")).toMatchObject({ selection: "single", maxCount: 1, hasMixTag: true });
    expect(axis("contextual.program.program").evidence).toEqual(["metadata", "interpretive"]);
    const experiential = taxonomy.axes.filter((a) => a.attributeId.startsWith("experiential."));
    expect(experiential.every((a) => a.evidence.join() === "interpretive")).toBe(true);
  });

  it("앱이 읽는 taxonomy.json이 문서와 같다 (문서를 고치면 taxonomy:build를 다시 실행)", () => {
    const json = JSON.parse(readFileSync(path.join(root, "lib", "taxonomy", "taxonomy.json"), "utf8"));
    expect(summarize(json)).toEqual(summarize(taxonomy));
    expect(json.tags.map((t: { id: string }) => t.id)).toEqual(taxonomy.tags.map((t) => t.id));
  });
});
