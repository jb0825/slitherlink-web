"use client";

import type { ReactNode } from "react";
import { enabledSizes } from "@/core/config";
import buttonStyles from "@/ui/controls/Button.module.css";
import { ThemeCycleButton, ThemeSelect } from "@/ui/controls/ThemeSelect";
import { ChartIcon, HelpIcon, LogoIcon, SidebarIcon, SizeIcon } from "@/ui/icons/Icons";
import styles from "./App.module.css";
import type { View } from "./view";

export type { View };

/**
 * 좌측 사이드바 내비게이션: 크기(5×5·7×7·10×10, §8 활성 크기)와 통계·도움말 메뉴, 테마 선택.
 * 접으면 아이콘만 보인다. 펼침/접힘 모양은 App의 data-sidebar와 CSS가 정한다
 * (값이 없으면 화면 폭에 따라: 데스크톱 펼침, 모바일 접힘).
 */
export function Sidebar({
  view,
  activeSize,
  disabled,
  onSelectSize,
  onSelectStats,
  onSelectHelp,
  onToggle,
}: {
  view: View;
  /** 게임 화면에서 지금 보이는(또는 준비 중인) 크기. 첫 퍼즐을 불러오기 전에는 null */
  activeSize: number | null;
  /** 첫 퍼즐을 불러오는 중 */
  disabled: boolean;
  onSelectSize: (size: number) => void;
  onSelectStats: () => void;
  onSelectHelp: () => void;
  onToggle: () => void;
}) {
  return (
    <nav className={styles.sidebar} aria-label="메뉴">
      <div className={styles.brand}>
        <span className={styles.brandName}>
          <LogoIcon className={buttonStyles.icon} />
          <span className={styles.title}>Slitherlink</span>
        </span>
        <button
          type="button"
          className={`${buttonStyles.button} ${buttonStyles.ghost} ${buttonStyles.iconOnly}`}
          aria-label="메뉴 접기/펼치기"
          title="메뉴 접기/펼치기"
          onClick={onToggle}
        >
          <SidebarIcon className={buttonStyles.icon} />
        </button>
      </div>

      <ul className={styles.navList}>
        {enabledSizes().map((n) => (
          <NavItem
            key={n}
            label={`${n}×${n}`}
            icon={<SizeIcon n={n} />}
            current={view === "game" && activeSize === n}
            disabled={disabled}
            onClick={() => onSelectSize(n)}
          />
        ))}
      </ul>

      {/* 모바일 상단 바에서만 보이는 크기 ↔ 통계·도움말 구분선 */}
      <div className={styles.navDivider} aria-hidden="true" />

      {/* 통계·도움말: 좌측 사이드바에서는 아래쪽(테마 위)에 둔다 */}
      <ul className={`${styles.navList} ${styles.navBottom}`}>
        <NavItem
          label="통계"
          icon={<ChartIcon />}
          current={view === "stats"}
          onClick={onSelectStats}
        />
        <NavItem
          label="도움말"
          icon={<HelpIcon />}
          current={view === "help"}
          onClick={onSelectHelp}
        />
      </ul>

      <div className={styles.sidebarFooter}>
        <ThemeSelect className={styles.whenExpanded} />
        <ThemeCycleButton className={styles.whenCollapsed} />
      </div>
    </nav>
  );
}

function NavItem({
  label,
  icon,
  current,
  disabled = false,
  onClick,
}: {
  label: string;
  icon: ReactNode;
  current: boolean;
  disabled?: boolean;
  onClick: () => void;
}) {
  return (
    <li>
      <button
        type="button"
        className={styles.navItem}
        aria-current={current ? "page" : undefined}
        aria-label={label}
        title={label}
        disabled={disabled}
        onClick={onClick}
      >
        <span className={buttonStyles.icon}>{icon}</span>
        <span className={styles.navLabel}>{label}</span>
      </button>
    </li>
  );
}
