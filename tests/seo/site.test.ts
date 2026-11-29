import { describe, expect, it } from "vitest";
import { SIZES } from "@/core/config";
import {
  absoluteUrl,
  buildJsonLd,
  buildLlmsTxt,
  faqs,
  jsonLdScript,
  normalizeSiteUrl,
  SITE_DESCRIPTION,
  UNAFFILIATED_NOTE,
} from "@/seo/site";

describe("site URL", () => {
  it("환경 변수가 없으면 로컬 주소, 끝의 /는 뗀다", () => {
    expect(normalizeSiteUrl(undefined)).toBe("http://localhost:3000");
    expect(normalizeSiteUrl("  ")).toBe("http://localhost:3000");
    expect(normalizeSiteUrl("https://a.example/sub/")).toBe("https://a.example/sub");
  });

  it("하위 경로를 유지해 절대 주소를 만든다", () => {
    expect(absoluteUrl("sitemap.xml", "https://a.example/sub")).toBe(
      "https://a.example/sub/sitemap.xml",
    );
    expect(absoluteUrl("/", "https://a.example")).toBe("https://a.example/");
  });
});

describe("구조화 데이터", () => {
  const ld = buildJsonLd("https://a.example") as { "@graph": Record<string, unknown>[] };

  it("WebSite·WebApplication·FAQPage를 담는다", () => {
    const types = ld["@graph"].map((n) => n["@type"]);
    expect(types).toContainEqual("WebSite");
    expect(types).toContainEqual(["WebApplication", "VideoGame"]);
    expect(types).toContainEqual("FAQPage");
  });

  it("FAQ 질문 수와 일치하고 모든 답이 비어 있지 않다", () => {
    const faq = ld["@graph"].find((n) => n["@type"] === "FAQPage") as {
      mainEntity: { acceptedAnswer: { text: string } }[];
    };
    expect(faq.mainEntity).toHaveLength(faqs().length);
    for (const q of faq.mainEntity) expect(q.acceptedAnswer.text.length).toBeGreaterThan(0);
  });

  it("스크립트 문자열에 '<'가 남지 않는다", () => {
    expect(jsonLdScript()).not.toContain("<");
    expect(JSON.parse(jsonLdScript())).toBeTruthy();
  });
});

describe("llms.txt", () => {
  const txt = buildLlmsTxt("https://a.example");

  it("제목·요약 인용으로 시작한다 (llmstxt.org 형식)", () => {
    const [h1, , quote] = txt.split("\n");
    expect(h1.startsWith("# ")).toBe(true);
    expect(quote.startsWith("> ")).toBe(true);
  });

  it("활성 크기를 모두 적고 사이트 주소를 링크한다", () => {
    for (const s of SIZES.filter((x) => x.enabled)) expect(txt).toContain(`${s.n}×${s.n}`);
    expect(txt).toContain("(https://a.example/)");
  });
});

describe("방송 이름(데블스 플랜) 표기", () => {
  it("방송 이름을 쓰는 FAQ 답과 llms.txt에는 비공식·무관 문장이 함께 있다", () => {
    const mentions = faqs().filter((f) => f.answer.includes("데블스 플랜"));
    expect(mentions.length).toBeGreaterThan(0);
    for (const f of mentions) expect(f.answer).toContain(UNAFFILIATED_NOTE);
    expect(buildLlmsTxt()).toContain(UNAFFILIATED_NOTE);
  });

  it("설명은 공식 게임이라고 말하지 않는다", () => {
    expect(SITE_DESCRIPTION).not.toMatch(/공식/);
  });
});
