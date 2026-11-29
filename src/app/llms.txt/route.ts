import { buildLlmsTxt } from "@/seo/site";

// AI 검색 엔진·LLM용 사이트 요약 (https://llmstxt.org). 빌드 때 out/llms.txt로 만든다.
export const dynamic = "force-static";

export function GET() {
  return new Response(buildLlmsTxt(), {
    headers: { "Content-Type": "text/plain; charset=utf-8" },
  });
}
