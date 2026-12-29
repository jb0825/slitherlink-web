// 인라인 SVG 아이콘. 색은 currentColor, 크기는 CSS(.icon → --size-icon)로 정한다.
// 모두 장식용이라 aria-hidden이며, 의미는 버튼의 글자나 aria-label이 전한다.

import type { ReactNode, SVGProps } from "react";

type IconProps = Omit<SVGProps<SVGSVGElement>, "children">;

function Svg({ children, ...props }: IconProps & { children: ReactNode }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
      {...props}
    >
      {children}
    </svg>
  );
}

/** 정답 확인: 눈 */
export function EyeIcon(props: IconProps) {
  return (
    <Svg {...props}>
      <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12Z" />
      <circle cx="12" cy="12" r="3" />
    </Svg>
  );
}

/** 초기화: 반시계 방향 화살표 */
export function ResetIcon(props: IconProps) {
  return (
    <Svg {...props}>
      <path d="M3 12a9 9 0 1 0 3-6.7" />
      <path d="M3 4v5h5" />
    </Svg>
  );
}

/** 다시 풀기: 시계 방향 화살표 + 재생 삼각형 (§3.11). 초기화(반시계 화살표)와 구분한다 */
export function ReplayIcon(props: IconProps) {
  return (
    <Svg {...props}>
      <path d="M21 12a9 9 0 1 1-3-6.7" />
      <path d="M21 4v5h-5" />
      <path d="M10 9v6l5-3Z" />
    </Svg>
  );
}

/** 되돌리기: 왼쪽으로 굽은 화살표 (§3.12). 초기화(원형 화살표)와 구분한다 */
export function UndoIcon(props: IconProps) {
  return (
    <Svg {...props}>
      <path d="M9 14 4 9l5-5" />
      <path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11" />
    </Svg>
  );
}

export function PauseIcon(props: IconProps) {
  return (
    <Svg {...props}>
      <path d="M9 5v14M15 5v14" />
    </Svg>
  );
}

export function PlayIcon(props: IconProps) {
  return (
    <Svg {...props}>
      <path d="M7 5v14l12-7Z" />
    </Svg>
  );
}

/** 선 그리기: 두 점을 잇는 선 */
export function LineIcon(props: IconProps) {
  return (
    <Svg {...props}>
      <path d="M5 12h14" strokeWidth={3} />
      <circle cx="5" cy="12" r="1.5" fill="currentColor" />
      <circle cx="19" cy="12" r="1.5" fill="currentColor" />
    </Svg>
  );
}

/** X 그리기 */
export function CrossIcon(props: IconProps) {
  return (
    <Svg {...props}>
      <path d="M7 7l10 10M17 7 7 17" />
    </Svg>
  );
}

/** 통계: 막대 그래프 */
export function ChartIcon(props: IconProps) {
  return (
    <Svg {...props}>
      <path d="M4 20h16" />
      <path d="M7 16v-5M12 16V6M17 16v-8" />
    </Svg>
  );
}

/** 퍼즐 크기 메뉴: 테두리 안에 칸 수를 적은 배지 */
export function SizeIcon({ n, ...props }: IconProps & { n: number }) {
  return (
    <Svg {...props}>
      <rect x="3" y="3" width="18" height="18" rx="4" />
      <text
        x="12"
        y="12.5"
        textAnchor="middle"
        dominantBaseline="central"
        fill="currentColor"
        stroke="none"
        fontSize={n >= 10 ? 9 : 11}
        fontWeight={700}
      >
        {n}
      </text>
    </Svg>
  );
}

/** 사이드바 접기/펼치기 */
export function SidebarIcon(props: IconProps) {
  return (
    <Svg {...props}>
      <rect x="3" y="4" width="18" height="16" rx="3" />
      <path d="M9 4v16" />
    </Svg>
  );
}

export function SunIcon(props: IconProps) {
  return (
    <Svg {...props}>
      <circle cx="12" cy="12" r="4" />
      <path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" />
    </Svg>
  );
}

export function MoonIcon(props: IconProps) {
  return (
    <Svg {...props}>
      <path d="M20 14.5A8 8 0 0 1 9.5 4 8 8 0 1 0 20 14.5Z" />
    </Svg>
  );
}

/** 자동(시스템) 테마: 모니터 */
export function SystemIcon(props: IconProps) {
  return (
    <Svg {...props}>
      <rect x="3" y="4" width="18" height="12" rx="2" />
      <path d="M8 20h8M12 16v4" />
    </Svg>
  );
}

/** 로고: 닫힌 루프. 파비콘(src/app/icon.svg, favicon.ico)도 같은 모양이라 바꾸면 함께 바꾼다 */
export function LogoIcon(props: IconProps) {
  return (
    <Svg {...props}>
      <path d="M5 5h9v5h5v9H10v-5H5Z" />
    </Svg>
  );
}

/** 도움말: 원 안의 물음표 */
export function HelpIcon(props: IconProps) {
  return (
    <Svg {...props}>
      <circle cx="12" cy="12" r="9" />
      <path d="M9.5 9.5a2.5 2.5 0 1 1 3.5 2.3c-.6.3-1 .8-1 1.5v.7" />
      <circle cx="12" cy="17" r="0.5" fill="currentColor" />
    </Svg>
  );
}

/** 도움말 예시: 규칙에 맞음 */
export function CheckIcon(props: IconProps) {
  return (
    <Svg {...props}>
      <path d="M5 12.5l4.5 4.5L19 7.5" />
    </Svg>
  );
}

/** 확대: 돋보기 + (§8) */
export function ZoomInIcon(props: IconProps) {
  return (
    <Svg {...props}>
      <circle cx="11" cy="11" r="7" />
      <path d="m20 20-4-4" />
      <path d="M11 8v6M8 11h6" />
    </Svg>
  );
}

/** 축소: 돋보기 − (§8) */
export function ZoomOutIcon(props: IconProps) {
  return (
    <Svg {...props}>
      <circle cx="11" cy="11" r="7" />
      <path d="m20 20-4-4" />
      <path d="M8 11h6" />
    </Svg>
  );
}

/** 맞춤: 네 모서리 괄호 — 보드 전체 보기 (§8) */
export function FitIcon(props: IconProps) {
  return (
    <Svg {...props}>
      <path d="M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5" />
    </Svg>
  );
}
