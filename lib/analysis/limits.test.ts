import { describe, expect, it } from "vitest";
import { evaluateLimits, kstLabel, periodBounds } from "./limits";

describe("한도 기간 (한국 시간)", () => {
  it("한국 시간 자정을 기준으로 하루가 바뀐다", () => {
    // UTC 14:59 = 한국 23:59 → 아직 12월 18일
    const before = periodBounds(new Date("2026-12-18T14:59:00Z"));
    expect(before.dayStart.toISOString()).toBe("2026-12-17T15:00:00.000Z");
    expect(before.nextDay.toISOString()).toBe("2026-12-18T15:00:00.000Z");
    // UTC 15:00 = 한국 19일 0시 → 새 하루
    const after = periodBounds(new Date("2026-12-18T15:00:00Z"));
    expect(after.dayStart.toISOString()).toBe("2026-12-18T15:00:00.000Z");
    expect(kstLabel(after.nextDay)).toBe("12월 20일 0시");
  });

  it("월 예산은 한국 시간 1일 0시에 바뀌고, 연말을 넘어간다", () => {
    const b = periodBounds(new Date("2026-12-31T15:30:00Z")); // 한국 2027-01-01 00:30
    expect(b.monthStart.toISOString()).toBe("2026-12-31T15:00:00.000Z");
    expect(b.nextMonth.toISOString()).toBe("2027-01-31T15:00:00.000Z");
    const dec = periodBounds(new Date("2026-12-31T14:00:00Z")); // 한국 12-31 23:00
    expect(kstLabel(dec.nextMonth)).toBe("1월 1일 0시");
  });

  it("하루 건수나 월 예산에 닿으면 분석만 멈춘다", () => {
    const b = periodBounds(new Date("2026-12-18T03:00:00Z"));
    const s = { dailyLimit: 1, monthlyBudget: 10 };
    expect(evaluateLimits(s, { today: 0, spent: 0 }, b).blocked).toBe(false);
    const daily = evaluateLimits(s, { today: 1, spent: 0.01 }, b);
    expect(daily).toMatchObject({ blocked: true, kind: "daily" });
    const monthly = evaluateLimits({ dailyLimit: 50, monthlyBudget: 10 }, { today: 3, spent: 10 }, b);
    expect(monthly).toMatchObject({ blocked: true, kind: "monthly" });
    expect(evaluateLimits({ dailyLimit: 0, monthlyBudget: 10 }, { today: 0, spent: 0 }, b).blocked).toBe(true);
  });
});
