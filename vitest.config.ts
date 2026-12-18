import path from "node:path";
import { defineConfig } from "vitest/config";

// 핵심 동작만 가볍게 확인하는 테스트 설정. 테스트 파일은 확인 대상 옆에 *.test.ts로 둔다.
export default defineConfig({
  resolve: { alias: { "@": path.resolve(import.meta.dirname) } },
  test: { include: ["**/*.test.ts"], exclude: ["node_modules/**", ".next/**"] },
});
