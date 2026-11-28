"use client";

import type { ReactNode } from "react";
import { THEME_PREFERENCES, type ThemePreference } from "@/ui/theme/theme";
import { useThemePreference } from "@/ui/theme/useTheme";
import { MoonIcon, SunIcon, SystemIcon } from "@/ui/icons/Icons";
import buttonStyles from "./Button.module.css";
import { Segmented } from "./Segmented";

const LABELS: Record<ThemePreference, string> = {
  light: "라이트",
  dark: "다크",
  system: "자동",
};

const ICONS: Record<ThemePreference, ReactNode> = {
  light: <SunIcon />,
  dark: <MoonIcon />,
  system: <SystemIcon />,
};

const OPTIONS = THEME_PREFERENCES.map((value) => ({ value, label: LABELS[value] }));

/** 라이트 → 다크 → 자동 → 라이트 … (접힌 사이드바의 아이콘 버튼) */
export function nextThemePreference(pref: ThemePreference): ThemePreference {
  const i = THEME_PREFERENCES.indexOf(pref);
  return THEME_PREFERENCES[(i + 1) % THEME_PREFERENCES.length];
}

/** 라이트 / 다크 / 자동 선택 (§9) */
export function ThemeSelect({ className }: { className?: string }) {
  const [pref, setPref] = useThemePreference();
  return (
    <Segmented
      name="theme"
      legend="테마"
      options={OPTIONS}
      value={pref}
      onChange={setPref}
      compact
      className={className}
    />
  );
}

/** 접힌 사이드바용: 누를 때마다 다음 테마로 바꾸는 아이콘 버튼 */
export function ThemeCycleButton({ className }: { className?: string }) {
  const [pref, setPref] = useThemePreference();
  const next = nextThemePreference(pref);
  return (
    <button
      type="button"
      className={`${buttonStyles.button} ${buttonStyles.ghost} ${buttonStyles.iconOnly} ${className ?? ""}`}
      aria-label={`테마: ${LABELS[pref]} (누르면 ${LABELS[next]})`}
      title={`테마: ${LABELS[pref]}`}
      onClick={() => setPref(next)}
    >
      <span className={buttonStyles.icon}>{ICONS[pref]}</span>
    </button>
  );
}
