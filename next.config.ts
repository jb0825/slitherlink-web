import type { NextConfig } from "next";

// 정적 호스팅 전용 (AGENTS.md §7.1.1). 서버 런타임 기능은 사용하지 않는다.
const nextConfig: NextConfig = {
  output: "export",
  reactStrictMode: true,
  images: { unoptimized: true },
};

export default nextConfig;
