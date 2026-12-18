import { describe, expect, it } from "vitest";
import { createSessionToken, SESSION_MAX_AGE_SECONDS, verifySessionToken } from "./session-token";

const SECRET = "test-secret-that-is-long-enough-1234567890";
const NOW = Date.UTC(2026, 11, 18, 0, 0, 0);

describe("세션 토큰", () => {
  it("만든 토큰은 같은 비밀값으로 검증된다", async () => {
    const { token } = await createSessionToken(SECRET, NOW);
    expect(await verifySessionToken(token, SECRET, NOW)).toBe(true);
  });

  it("7일이 지나면 만료된다", async () => {
    const { token } = await createSessionToken(SECRET, NOW);
    const justBefore = NOW + (SESSION_MAX_AGE_SECONDS - 1) * 1000;
    const after = NOW + SESSION_MAX_AGE_SECONDS * 1000;
    expect(await verifySessionToken(token, SECRET, justBefore)).toBe(true);
    expect(await verifySessionToken(token, SECRET, after)).toBe(false);
  });

  it("만료 시각을 고치거나 다른 비밀값을 쓰면 거부된다", async () => {
    const { token } = await createSessionToken(SECRET, NOW);
    const [v, exp, sig] = token.split(".");
    const forged = `${v}.${Number(exp) + 999999}.${sig}`;
    expect(await verifySessionToken(forged, SECRET, NOW)).toBe(false);
    expect(await verifySessionToken(token, SECRET + "x", NOW)).toBe(false);
  });

  it("비어 있거나 모양이 틀린 토큰은 거부된다", async () => {
    expect(await verifySessionToken(undefined, SECRET, NOW)).toBe(false);
    expect(await verifySessionToken("abc", SECRET, NOW)).toBe(false);
  });

  it("비밀값이 없거나 짧으면 토큰을 만들지 않는다", async () => {
    await expect(createSessionToken(undefined, NOW)).rejects.toThrow();
    await expect(createSessionToken("short", NOW)).rejects.toThrow();
  });
});
