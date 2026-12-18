import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  cacheComponents: true,
  // 첫 주소(/)는 라이브러리로 보낸다. 로그인하지 않았으면 Proxy가 다시 로그인 화면으로 보낸다.
  async redirects() {
    return [{ source: "/", destination: "/library", permanent: false }];
  },
  partialPrefetching: true,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
