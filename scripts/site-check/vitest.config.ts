import path from "node:path";
import { defineConfig } from "vitest/config";

// 사이트별 수집 시험 전용 설정. 평소 npm test에는 들어가지 않는다 (실제 외부 사이트에 접속하므로).
const root = path.resolve(import.meta.dirname, "../..");
export default defineConfig({
  resolve: {
    alias: {
      "@": root,
      // 앱 코드의 "server-only" 표시는 Next.js 밖에서 실행할 때 빈 모듈로 바꾼다
      "server-only": path.resolve(import.meta.dirname, "server-only-stub.ts"),
    },
  },
  test: { root, include: ["scripts/site-check/*.site.ts"], testTimeout: 30 * 60 * 1000 },
});
