import type { Metadata, Viewport } from "next";
import { Noto_Sans_KR } from "next/font/google";
import "@/ui/theme/tokens.css";
import "./globals.css";
import { THEME_INIT_SCRIPT } from "@/ui/theme/theme";
import { ThemeSync } from "@/ui/theme/ThemeSync";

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

export const metadata: Metadata = {
  title: "Slitherlink",
  description: "유일해가 보장된 슬리더 링크 퍼즐",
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
