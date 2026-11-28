// 테마 설정 store (브라우저 전용). useSyncExternalStore로 구독한다.
// 저장소 접근은 src/state/storage.ts를 거친다(§11.1). 값 형식은 JSON 문자열("light" 등)이며
// layout.tsx의 인라인 스크립트(THEME_INIT_SCRIPT)가 같은 키·형식을 직접 읽는다.
import { readRaw as readStorage, writeRaw as writeStorage } from "@/state/storage";
import {
  DARK_QUERY,
  DEFAULT_THEME,
  THEME_STORAGE_KEY,
  parseThemePreference,
  resolveTheme,
  type ResolvedTheme,
  type ThemePreference,
} from "./theme";

const readRaw = () => readStorage(THEME_STORAGE_KEY);
// 시크릿 모드·용량 초과·차단이면 저장만 조용히 실패한다 (§11.1)
const writeRaw = (value: string) => void writeStorage(THEME_STORAGE_KEY, value);

function systemIsDark(): boolean {
  try {
    return window.matchMedia(DARK_QUERY).matches;
  } catch {
    return false;
  }
}

// 저장소를 쓸 수 없어도 이번 세션 동안은 선택이 유지되도록 메모리에도 둔다.
let current: ThemePreference | null = null;
const listeners = new Set<() => void>();

export function getThemePreference(): ThemePreference {
  if (current == null) current = parseThemePreference(readRaw());
  return current;
}

export function getServerThemePreference(): ThemePreference {
  return DEFAULT_THEME;
}

export function getResolvedTheme(): ResolvedTheme {
  return resolveTheme(getThemePreference(), systemIsDark());
}

/** 현재 설정을 <html data-theme>에 반영한다. */
export function applyTheme(): void {
  document.documentElement.setAttribute("data-theme", getResolvedTheme());
}

function emit(): void {
  applyTheme();
  for (const l of listeners) l();
}

export function setThemePreference(pref: ThemePreference): void {
  current = pref;
  writeRaw(JSON.stringify(pref));
  emit();
}

/**
 * 구독: OS 설정 변경(system일 때 반영)과 다른 탭에서의 변경을 함께 듣는다.
 * 첫 구독자가 생길 때 리스너를 달고, 마지막 구독자가 떠나면 뗀다.
 */
export function subscribeTheme(listener: () => void): () => void {
  listeners.add(listener);
  if (listeners.size === 1) attach();
  return () => {
    listeners.delete(listener);
    if (listeners.size === 0) detach();
  };
}

let mql: MediaQueryList | null = null;

function onSystemChange() {
  if (getThemePreference() === "system") emit();
}

function onStorage(e: StorageEvent) {
  if (e.key !== THEME_STORAGE_KEY) return;
  current = parseThemePreference(e.newValue);
  emit();
}

function attach() {
  try {
    mql = window.matchMedia(DARK_QUERY);
    mql.addEventListener("change", onSystemChange);
  } catch {
    mql = null;
  }
  window.addEventListener("storage", onStorage);
}

function detach() {
  mql?.removeEventListener("change", onSystemChange);
  mql = null;
  window.removeEventListener("storage", onStorage);
}
