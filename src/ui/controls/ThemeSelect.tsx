"use client";

import { THEME_PREFERENCES, type ThemePreference } from "@/ui/theme/theme";
import { useThemePreference } from "@/ui/theme/useTheme";
import styles from "./ThemeSelect.module.css";

const LABELS: Record<ThemePreference, string> = {
  light: "라이트",
  dark: "다크",
  system: "자동",
};

/** 라이트 / 다크 / 자동 선택 (§9). 라디오 그룹이라 키보드 방향키로도 바꿀 수 있다. */
export function ThemeSelect() {
  const [pref, setPref] = useThemePreference();
  return (
    <fieldset className={styles.group}>
      <legend className={styles.legend}>테마</legend>
      {THEME_PREFERENCES.map((value) => (
        <label key={value} className={styles.option}>
          <input
            className={styles.input}
            type="radio"
            name="theme"
            value={value}
            checked={pref === value}
            onChange={() => setPref(value)}
          />
          <span className={styles.label}>{LABELS[value]}</span>
        </label>
      ))}
    </fieldset>
  );
}
