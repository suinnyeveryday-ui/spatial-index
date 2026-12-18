import { describe, expect, it } from "vitest";
import { descriptiveLabel, pickLabel, tagLabel } from "./labels";

const OAK = "physical.material.material_family.timber.oak";

describe("한·영 표시", () => {
  it("표시 방식에 따라 영어·한국어·병기를 고른다", () => {
    expect(tagLabel(OAK, "both")).toEqual({ main: "Oak", sub: "오크", mainLang: "en" });
    expect(tagLabel(OAK, "en")).toEqual({ main: "Oak", sub: null, mainLang: "en" });
    expect(tagLabel(OAK, "ko")).toEqual({ main: "오크", sub: null, mainLang: "ko" });
  });

  it("한국어가 없거나 같으면 한 번만 보여 준다", () => {
    expect(pickLabel("CLT", null, "ko")).toEqual({ main: "CLT", sub: null, mainLang: "en" });
    expect(pickLabel("CLT", "CLT", "both").sub).toBeNull();
  });

  it("Descriptive Tag는 원문과 번역을 한 태그로 보여 준다", () => {
    const en = { phrase: "spiral stair", lang: "en" as const, translation: "나선 계단" };
    expect(descriptiveLabel(en, "both")).toEqual({ main: "spiral stair", sub: "나선 계단", mainLang: "en" });
    expect(descriptiveLabel(en, "ko").main).toBe("나선 계단");
    const ko = { phrase: "복층 보이드", lang: "ko" as const, translation: null };
    expect(descriptiveLabel(ko, "en").main).toBe("복층 보이드");
    expect(descriptiveLabel(ko, "both")).toEqual({ main: "복층 보이드", sub: null, mainLang: "ko" });
  });
});
