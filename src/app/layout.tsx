import type { Metadata, Viewport } from "next";
import "@/ui/theme/tokens.css";
import "./globals.css";

export const metadata: Metadata = {
  title: "슬리더 링크",
  description: "유일해가 보장된 슬리더 링크 퍼즐",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="ko">
      <body>{children}</body>
    </html>
  );
}
