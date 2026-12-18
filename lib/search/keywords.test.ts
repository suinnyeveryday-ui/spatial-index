import { describe, expect, it } from "vitest";
import { likeEscape, parseKeywords } from "./keywords";

const OAK = "physical.material.material_family.timber.oak";
const DIFFUSED = "perceptual.light.delivery.diffused";
const WOOD_LIKE = "physical.material.material_appearance.wood_like";

describe("키워드 검색어 해석", () => {
  it("영어·한국어 어느 쪽으로 써도 같은 태그 ID가 된다", () => {
    expect(parseKeywords("오크")[0].tagIds).toEqual([OAK]);
    expect(parseKeywords("Oak")[0].tagIds).toEqual([OAK]);
    expect(parseKeywords("확산광")[0].tagIds).toEqual(parseKeywords("DIFFUSED")[0].tagIds);
  });

  it("한영 혼용 검색어는 말마다 따로 바꾼다", () => {
    const terms = parseKeywords("오크 diffused 계단");
    expect(terms.map((t) => t.tagIds)).toEqual([[OAK], [DIFFUSED], []]);
    expect(terms[2].text).toBe("계단");
  });

  it("여러 낱말 이름과 하이픈 표기를 하나로 맞춘다", () => {
    expect(parseKeywords("목재 느낌")).toEqual([{ text: "목재 느낌", tagIds: [WOOD_LIKE] }]);
    expect(parseKeywords("wood like")[0].tagIds).toEqual([WOOD_LIKE]);
    expect(parseKeywords("low key")[0].tagIds).toEqual(parseKeywords("어두운")[0].tagIds);
  });

  it("태그가 아닌 말은 글 검색으로 남기고, 같은 말은 한 번만", () => {
    expect(parseKeywords("  Kyoto   kyoto ")).toEqual([{ text: "kyoto", tagIds: [] }]);
    expect(likeEscape("50%_off")).toBe("50\\%\\_off");
  });
});
