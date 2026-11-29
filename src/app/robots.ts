import type { MetadataRoute } from "next";
import { absoluteUrl } from "@/seo/site";

// 정적 export에서 빌드 때 out/robots.txt로 만든다
export const dynamic = "force-static";

/**
 * 모든 검색 엔진과 AI 검색·답변 엔진의 수집을 허용한다(사이트 전체가 공개 게임 화면).
 * AI 크롤러와 국내 검색 엔진(Naver Yeti, Daum)은 이름으로도 명시해 둔다.
 */
const NAMED_CRAWLERS = [
  "GPTBot",
  "OAI-SearchBot",
  "ChatGPT-User",
  "ClaudeBot",
  "Claude-SearchBot",
  "Claude-User",
  "PerplexityBot",
  "Perplexity-User",
  "Google-Extended",
  "Applebot-Extended",
  "Bingbot",
  "Yeti",
  "Daumoa",
];

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      { userAgent: "*", allow: "/" },
      { userAgent: NAMED_CRAWLERS, allow: "/" },
    ],
    sitemap: absoluteUrl("sitemap.xml"),
  };
}
