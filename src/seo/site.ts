// 검색 엔진·AI 검색 엔진 최적화(SEO·GEO)에 쓰는 사이트 정보와 문서 생성 (순수 함수).
// 메타데이터(layout.tsx), 구조화 데이터(JSON-LD), robots·sitemap·llms.txt가 모두 이 값을 쓴다.

import { DIFFICULTIES, SIZES } from "@/core/config";

/**
 * 배포 주소. 빌드 때 `NEXT_PUBLIC_SITE_URL`로 지정한다(예: https://example.com 또는 하위 경로 포함).
 * 호스팅이 정해지기 전(t19)에는 로컬 주소를 쓴다. 끝의 `/`는 뗀다.
 */
export const SITE_URL = normalizeSiteUrl(process.env.NEXT_PUBLIC_SITE_URL);

export function normalizeSiteUrl(raw: string | undefined): string {
  const value = raw?.trim();
  if (!value) return "http://localhost:3000";
  return value.replace(/\/+$/, "");
}

/** 사이트 안 경로를 절대 주소로 */
export function absoluteUrl(path: string, base: string = SITE_URL): string {
  return `${base}/${path.replace(/^\/+/, "")}`;
}

export const SITE_NAME = "Slitherlink";
export const SITE_TITLE = "슬리더 링크 (Slitherlink) — 데블스 플랜 '울타리 치기' 퍼즐 무료 온라인";
export const SITE_DESCRIPTION =
  "정답이 하나뿐인 슬리더 링크(Slitherlink) 퍼즐을 브라우저에서 무료로 풀어 보세요. " +
  "5×5부터 30×30까지 여섯 가지 크기, 쉬움·어려움 난이도, 다크 모드, 진행 상황 자동 저장을 지원합니다. " +
  "넷플릭스 예능 '데블스 플랜'의 '울타리 치기'로 알려진 퍼즐입니다. " +
  "설치·회원가입 없이 PC와 모바일에서 바로 플레이할 수 있습니다.";

/**
 * 방송 이름은 "이 퍼즐이 어디서 알려졌는지"를 밝히는 사실 설명으로만 쓴다.
 * 공식 게임·제휴로 보이지 않게, 이름을 쓰는 곳(FAQ·llms.txt)에는 무관하다는 문장을 함께 둔다.
 */
export const UNAFFILIATED_NOTE =
  "이 사이트는 개인이 만든 비공식 게임이며 넷플릭스 및 '데블스 플랜' 제작사와 관련이 없습니다.";
export const SITE_KEYWORDS = [
  "슬리더 링크",
  "슬리더링크",
  "Slitherlink",
  "Slither Link",
  "Loop the Loop",
  "Fences",
  "데블스플랜",
  "데블스 플랜",
  "데블스플랜 게임",
  "울타리 치기",
  "울타리치기",
  "논리 퍼즐",
  "퍼즐 게임",
  "두뇌 게임",
  "무료 퍼즐",
  "온라인 퍼즐",
];

const DIFFICULTY_LABEL = { easy: "쉬움", hard: "어려움" } as const;

/** 활성화된 크기 표기 (예: ["5×5", "7×7", ...]) */
export function enabledSizeLabels(): string[] {
  return SIZES.filter((s) => s.enabled).map((s) => `${s.n}×${s.n}`);
}

export function difficultyLabels(): string[] {
  return DIFFICULTIES.map((d) => DIFFICULTY_LABEL[d]);
}

/** 규칙 (AGENTS.md §2.2, 도움말 화면과 같은 문구) */
export const RULES: readonly string[] = [
  "점과 점 사이에 선을 그어 하나의 닫힌 루프를 만듭니다.",
  "루프는 갈라지거나 교차하지 않습니다. 모든 점에는 선이 0개 또는 2개 연결됩니다.",
  "루프는 정확히 하나여야 합니다. 떨어진 루프가 둘 이상이면 정답이 아닙니다.",
  "숫자가 있는 칸은 네 변 중 선이 그어진 변의 개수가 숫자와 같아야 합니다.",
  "숫자가 없는 칸에는 제약이 없습니다.",
];

export interface Faq {
  readonly question: string;
  readonly answer: string;
}

/** 자주 묻는 질문. 구조화 데이터(FAQPage)와 llms.txt에 함께 쓴다. */
export function faqs(): Faq[] {
  const sizes = enabledSizeLabels().join(", ");
  return [
    {
      question: "슬리더 링크(Slitherlink)는 어떤 퍼즐인가요?",
      answer:
        "격자의 점과 점 사이에 선을 그어 하나의 닫힌 루프를 만드는 논리 퍼즐입니다. " +
        "칸 안의 숫자(0~3)는 그 칸을 둘러싼 네 변 중 루프가 지나가는 변의 개수를 뜻합니다. " +
        "Loop the Loop, Fences라고도 부릅니다.",
    },
    {
      question: "데블스 플랜에 나온 '울타리 치기'와 같은 퍼즐인가요?",
      answer:
        "네. 넷플릭스 예능 '데블스 플랜'의 '울타리 치기'로 알려진 퍼즐이 슬리더 링크입니다. " +
        "점을 이어 하나의 울타리(루프)를 치고, 칸의 숫자만큼 그 칸의 변을 울타리가 지나가게 하는 규칙이 같습니다. " +
        "방송처럼 다른 사람과 경쟁하지 않고 혼자 크기와 난이도를 골라 연습할 수 있습니다. " +
        UNAFFILIATED_NOTE,
    },
    {
      question: "슬리더 링크의 규칙은 무엇인가요?",
      answer: RULES.join(" "),
    },
    {
      question: "이 사이트의 문제는 정답이 하나뿐인가요?",
      answer:
        "네. 모든 문제는 솔버로 해의 개수를 세어 정답이 정확히 하나인 것만 출제합니다. " +
        "정답이 없거나 여러 개인 문제는 나오지 않습니다.",
    },
    {
      question: "어떤 크기와 난이도를 지원하나요?",
      answer:
        `${sizes} 크기를 지원하며, 크기마다 ${difficultyLabels().join("·")} 난이도를 고를 수 있습니다. ` +
        "쉬움은 기본 기법만으로, 어려움은 고급 추론 기법이 필요하지만 추측 없이 논리만으로 풀립니다.",
    },
    {
      question: "어떻게 조작하나요?",
      answer:
        "선 그리기 모드에서 빈 변을 누르면 선이, X 그리기 모드에서 누르면 '선이 없음' 표시(X)가 그려집니다. " +
        "표시된 변을 다시 누르면 지워집니다. 되돌리기(Ctrl+Z), 초기화, 정답 확인, 큰 보드의 확대·이동을 지원합니다.",
    },
    {
      question: "무료인가요? 회원가입이 필요한가요?",
      answer:
        "무료이며 회원가입이나 설치가 필요 없습니다. 진행 중인 퍼즐과 통계는 브라우저(localStorage)에만 저장되어 " +
        "다시 열면 이어서 풀 수 있습니다.",
    },
  ];
}

/** 구조화 데이터 (schema.org JSON-LD). 게임 앱 정보 + 자주 묻는 질문. */
export function buildJsonLd(base: string = SITE_URL): object {
  const url = absoluteUrl("", base);
  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "WebSite",
        "@id": `${url}#website`,
        url,
        name: SITE_NAME,
        alternateName: ["슬리더 링크", "슬리더링크", "울타리 치기"],
        description: SITE_DESCRIPTION,
        inLanguage: "ko",
      },
      {
        "@type": ["WebApplication", "VideoGame"],
        "@id": `${url}#app`,
        url,
        name: SITE_NAME,
        alternateName: ["슬리더 링크", "울타리 치기"],
        description: SITE_DESCRIPTION,
        inLanguage: "ko",
        applicationCategory: "GameApplication",
        genre: ["Puzzle", "Logic puzzle"],
        gamePlatform: ["Web browser", "Desktop", "Mobile"],
        operatingSystem: "Any (web browser)",
        isAccessibleForFree: true,
        offers: { "@type": "Offer", price: "0", priceCurrency: "KRW" },
        featureList: [
          `퍼즐 크기: ${enabledSizeLabels().join(", ")}`,
          `난이도: ${difficultyLabels().join(", ")}`,
          "모든 문제 유일해 보장",
          "선 그리기 / X 그리기 모드",
          "충족·초과 숫자 색 표시",
          "되돌리기, 초기화, 정답 확인, 다시 풀기",
          "큰 보드 확대·이동(핀치, 휠)",
          "라이트·다크·자동 테마",
          "진행 상황 자동 저장",
          "플레이·클리어 통계",
        ],
        isPartOf: { "@id": `${url}#website` },
      },
      {
        "@type": "FAQPage",
        "@id": `${url}#faq`,
        url,
        inLanguage: "ko",
        mainEntity: faqs().map((f) => ({
          "@type": "Question",
          name: f.question,
          acceptedAnswer: { "@type": "Answer", text: f.answer },
        })),
      },
    ],
  };
}

/** `<script type="application/ld+json">`에 넣을 문자열. `<`를 이스케이프해 스크립트 탈출을 막는다. */
export function jsonLdScript(base: string = SITE_URL): string {
  return JSON.stringify(buildJsonLd(base)).replace(/</g, "\\u003c");
}

/** AI 검색 엔진·LLM용 요약 문서 (https://llmstxt.org 형식) */
export function buildLlmsTxt(base: string = SITE_URL): string {
  const lines = [
    `# ${SITE_NAME} (슬리더 링크)`,
    "",
    `> ${SITE_DESCRIPTION}`,
    "",
    "브라우저에서 바로 플레이하는 슬리더 링크 웹 게임이다. 서버 없이 정적 사이트로 동작하며 " +
      "문제 생성·검증은 브라우저의 Web Worker에서 한다. 언어는 한국어.",
    "",
    "## 규칙",
    "",
    ...RULES.map((r, i) => `${i + 1}. ${r}`),
    "",
    "## 기능",
    "",
    `- 크기: ${enabledSizeLabels().join(", ")}`,
    `- 난이도: ${difficultyLabels().join(", ")} — 사람이 풀 때 필요한 추론 수준으로 판정(추측 불필요)`,
    "- 모든 문제는 솔버로 정답이 정확히 하나인지 검증한 뒤 출제",
    "- 선 그리기 / X 그리기 모드, 되돌리기(Ctrl+Z), 초기화, 정답 확인, 다시 풀기",
    "- 숫자 색으로 진행 상태 표시: 충족(회색), 초과(빨강), 클리어(초록)",
    "- 큰 보드 확대·이동, 라이트·다크·자동 테마, 진행 상황 자동 저장(localStorage), 플레이·클리어 통계",
    "- 무료, 회원가입·설치 불필요, PC·모바일 지원",
    "",
    "## 자주 묻는 질문",
    "",
    ...faqs().flatMap((f) => [`### ${f.question}`, "", f.answer, ""]),
    "## 링크",
    "",
    `- [게임 플레이](${absoluteUrl("", base)}): 슬리더 링크 퍼즐 게임 (도움말은 메뉴의 "도움말")`,
    "",
  ];
  return lines.join("\n");
}
