import type { Metadata, Viewport } from "next";
import "@/ui/theme/tokens.css";
import "./globals.css";
import { THEME_INIT_SCRIPT } from "@/ui/theme/theme";
import { ThemeSync } from "@/ui/theme/ThemeSync";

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
    <html lang="ko" suppressHydrationWarning>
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
