import type { Metadata, Viewport } from "next";
import { Noto_Sans_KR } from "next/font/google";
import "@/ui/theme/tokens.css";
import "./globals.css";
import { THEME_INIT_SCRIPT } from "@/ui/theme/theme";
import { ThemeSync } from "@/ui/theme/ThemeSync";
import { SITE_DESCRIPTION, SITE_KEYWORDS, SITE_NAME, SITE_TITLE, SITE_URL } from "@/seo/site";

/**
 * 기본 글꼴: Noto Sans KR (가변 글꼴, 100~900). 빌드 때 내려받아 정적 파일로 함께 배포하므로
 * 브라우저는 Google에 요청하지 않는다. 한글은 unicode-range로 나뉜 조각을 필요할 때만 받는다.
 * 미리 받기(preload)는 영문·숫자(latin)만 한다.
 */
const notoSansKr = Noto_Sans_KR({
  subsets: ["latin"],
  display: "swap",
  variable: "--font-sans",
});

// 검색 엔진·공유 미리보기 메타데이터. 값은 src/seo/site.ts 한 곳에서 관리한다.
const OG_IMAGE = {
  url: "./og.png",
  width: 1200,
  height: 630,
  alt: "슬리더 링크 — 선을 이어 하나의 고리를 완성하는 논리 퍼즐. 7×7 보드를 푸는 화면",
  type: "image/png",
};

export const metadata: Metadata = {
  metadataBase: new URL(`${SITE_URL}/`),
  title: { default: SITE_TITLE, template: `%s | ${SITE_NAME}` },
  description: SITE_DESCRIPTION,
  applicationName: SITE_NAME,
  keywords: SITE_KEYWORDS,
  category: "games",
  alternates: { canonical: "./" },
  robots: {
    index: true,
    follow: true,
    googleBot: { index: true, follow: true, "max-image-preview": "large" },
  },
  openGraph: {
    type: "website",
    locale: "ko_KR",
    url: "./",
    siteName: SITE_NAME,
    title: SITE_TITLE,
    description: SITE_DESCRIPTION,
    images: [OG_IMAGE],
  },
  twitter: {
    card: "summary_large_image",
    title: SITE_TITLE,
    description: SITE_DESCRIPTION,
    images: [OG_IMAGE],
  },
  formatDetection: { telephone: false, email: false, address: false },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    // 인라인 스크립트가 렌더 전에 data-theme을 붙이므로 하이드레이션 경고를 끈다 (§9)
    <html lang="ko" className={notoSansKr.variable} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />
      </head>
      <body>
        <ThemeSync />
        {children}
      </body>
    </html>
  );
}
