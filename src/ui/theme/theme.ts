// 테마 설정 (AGENTS.md §9). React에 의존하지 않는 부분.

import { STORAGE_KEYS } from "@/state/storage";

export type ThemePreference = "light" | "dark" | "system";
export type ResolvedTheme = "light" | "dark";

export const THEME_PREFERENCES: readonly ThemePreference[] = ["light", "dark", "system"];
export const DEFAULT_THEME: ThemePreference = "system";
export const THEME_STORAGE_KEY = STORAGE_KEYS.theme;
export const DARK_QUERY = "(prefers-color-scheme: dark)";

export function isThemePreference(value: unknown): value is ThemePreference {
  return value === "light" || value === "dark" || value === "system";
}

/** 저장된 원시 문자열(JSON) → 설정값. 없거나 잘못된 값이면 기본값. */
export function parseThemePreference(raw: string | null): ThemePreference {
  if (raw == null) return DEFAULT_THEME;
  try {
    const value: unknown = JSON.parse(raw);
    return isThemePreference(value) ? value : DEFAULT_THEME;
  } catch {
    return DEFAULT_THEME;
  }
}

export function resolveTheme(pref: ThemePreference, systemDark: boolean): ResolvedTheme {
  if (pref === "system") return systemDark ? "dark" : "light";
  return pref;
}

/**
 * 첫 페인트 전에 <html data-theme>을 지정하는 인라인 스크립트 (§9 깜빡임 방지).
 * layout.tsx의 <head>에 그대로 넣는다. 위 parse/resolve와 같은 규칙을 따라야 하며,
 * tests/ui/theme.test.ts에서 실제로 실행해 일치 여부를 확인한다.
 */
export const THEME_INIT_SCRIPT =
  `(function(){var t=${JSON.stringify(DEFAULT_THEME)};` +
  `try{var v=JSON.parse(localStorage.getItem(${JSON.stringify(THEME_STORAGE_KEY)}));` +
  `if(v==="light"||v==="dark"||v==="system")t=v}catch(e){}` +
  `if(t==="system"){try{t=matchMedia(${JSON.stringify(DARK_QUERY)}).matches?"dark":"light"}catch(e){t="light"}}` +
  `document.documentElement.setAttribute("data-theme",t)})()`;
