import { describe, expect, it } from "vitest";
import { hasActiveFilters, parseFilters, toggleHref, toQuery } from "./filters";

describe("라이브러리 필터 조건", () => {
  it("쉼표로 여러 값을 받고, 목록 밖 값은 버린다", () => {
    const f = parseFilters({ type: "space,Material,unknown", collect: ["link_only", "link_only"], analysis: "drop table", sort: "oldest", tag: [], desc: [] });
    expect(f).toEqual({ type: ["space", "material"], collect: ["link_only"], analysis: [], review: [], tag: [], desc: [], credit: [], q: "", sort: "oldest" });
    expect(hasActiveFilters(f)).toBe(true);
  });

  it("아무 조건이 없으면 최신순 전체", () => {
    const f = parseFilters({});
    expect(hasActiveFilters(f)).toBe(false);
    expect(toQuery(f)).toBe("");
  });

  it("값을 켜고 끄는 주소를 만든다", () => {
    const f = parseFilters({ type: "space" });
    expect(toggleHref(f, "type", "graphic")).toBe("/library?type=space%2Cgraphic");
    expect(toggleHref(f, "type", "space")).toBe("/library");
    expect(toggleHref(f, "review", "unreviewed")).toBe("/library?type=space&review=unreviewed");
  });

  it("태그 ID는 분류 체계에 있는 것만, 문구는 소문자로 받는다", () => {
    const f = parseFilters({ tag: ["physical.material.material_family.timber", "made.up"], desc: "Spiral  Stair" });
    expect(f.tag).toEqual(["physical.material.material_family.timber"]);
    expect(f.desc).toEqual(["spiral stair"]);
    expect(toQuery(f)).toBe("?tag=physical.material.material_family.timber&desc=spiral+stair");
  });

  it("키워드는 원래 언어 그대로, Credits는 번호만 받는다", () => {
    const f = parseFilters({ q: "  오크   diffused ", credit: ["3", "x", "-1"] });
    expect(f.q).toBe("오크 diffused");
    expect(f.credit).toEqual([3]);
    expect(hasActiveFilters(f)).toBe(true);
    expect(toQuery(f)).toBe("?credit=3&q=%EC%98%A4%ED%81%AC+diffused");
  });
});
