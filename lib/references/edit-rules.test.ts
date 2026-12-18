import { describe, expect, it } from "vitest";
import { checkAddTag, cleanDescriptive, mergeAiDescriptive, mergeAiTags } from "./edit-rules";

const space = { primary: "space" as const, secondary: [] };

describe("사용자 태그 편집 규칙", () => {
  it("목록 밖·중복 태그는 막는다", () => {
    expect(checkAddTag([], "made.up", space).ok).toBe(false);
    expect(checkAddTag(["perceptual.colour.temperature.warm"], "perceptual.colour.temperature.warm", space).ok).toBe(false);
  });

  it("단일 축에서 다른 태그를 고르면 기존 태그를 바꾼다", () => {
    const r = checkAddTag(["perceptual.colour.temperature.warm"], "perceptual.colour.temperature.cool", space);
    expect(r).toEqual({ ok: true, remove: ["perceptual.colour.temperature.warm"] });
  });

  it("상위·하위 태그는 함께 두지 않는다", () => {
    const r = checkAddTag(["physical.material.material_family.timber"], "physical.material.material_family.timber.oak", space);
    expect(r).toEqual({ ok: true, remove: ["physical.material.material_family.timber"] });
  });

  it("복수 축 최대 개수, Experiential 2개, 전체 15개를 지킨다", () => {
    const three = ["wood_like", "stone_like", "metal_like"].map((t) => `physical.material.material_appearance.${t}`);
    expect(checkAddTag(three, "physical.material.material_appearance.glass_like", space)).toMatchObject({ ok: false, error: expect.stringContaining("최대 3") });
    const exp = ["experiential.atmosphere.mood.calm", "experiential.openness.spatial_enclosure.expansive"];
    expect(checkAddTag(exp, "experiential.intimacy.human_scale.intimate", space)).toMatchObject({ ok: false, error: expect.stringContaining("Experiential") });
  });

  it("유형에 쓰지 않는 속성은 막고, 유형이 없으면 묻지 않는다", () => {
    expect(checkAddTag([], "perceptual.light.source.natural_light", { primary: "graphic", secondary: [] }).ok).toBe(false);
    expect(checkAddTag([], "perceptual.light.source.natural_light", { primary: null, secondary: [] }).ok).toBe(true);
  });

  it("Descriptive Tag를 정리한다", () => {
    expect(cleanDescriptive("  spiral   stair ")).toEqual({ ok: true, phrase: "spiral stair", normalized: "spiral stair" });
    expect(cleanDescriptive("Oak").ok).toBe(false);
    expect(cleanDescriptive("x".repeat(61)).ok).toBe(false);
  });
});

describe("재분석 결과와 사용자 수정 합치기", () => {
  const ai = (ids: string[]) => ids.map((tagId) => ({ tagId }));
  it("사용자가 지운 태그와 사용자 축을 침범하는 AI 태그는 버린다", () => {
    const user = ["perceptual.colour.temperature.cool"];
    const out = mergeAiTags(
      user,
      ai(["perceptual.colour.temperature.warm", "physical.material.material_appearance.wood_like", "perceptual.light.source.natural_light"]),
      ["perceptual.light.source.natural_light"],
    );
    expect(out.map((t) => t.tagId)).toEqual(["physical.material.material_appearance.wood_like"]);
  });
  it("사용자 하위 태그가 있으면 AI 상위 태그를 붙이지 않는다", () => {
    const out = mergeAiTags(["physical.material.material_family.timber.oak"], ai(["physical.material.material_family.timber"]), []);
    expect(out).toEqual([]);
  });
  it("Descriptive: 지운 것은 다시 붙지 않고 5개를 넘지 않는다", () => {
    const d = (phrase: string, translation: string | null = null) => ({ phrase, translation });
    expect(mergeAiDescriptive(["a", "b", "c", "d"], 4, [d("Spiral stair"), d("e"), d("f")], ["spiral stair"])).toEqual([d("e")]);
    // 단수·복수만 다른 문구도 지운 것으로 본다
    expect(mergeAiDescriptive([], 0, [d("minimal furnishing"), d("bookshelves")], ["minimal furnishings"])).toEqual([d("bookshelves")]);
    // 사용자가 한국어로 적은 태그와 AI 번역이 같으면 같은 태그다 (번역을 따로 등록하지 않음)
    expect(mergeAiDescriptive(["복층 보이드"], 1, [d("double-height void", "복층 보이드"), d("loft", "로프트")], [])).toEqual([d("loft", "로프트")]);
  });
});
