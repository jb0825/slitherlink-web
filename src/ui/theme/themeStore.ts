// 테마 설정 store (브라우저 전용). useSyncExternalStore로 구독한다.
//
// TODO(t6): localStorage 직접 접근은 임시 구현이다. t6의 src/state/storage.ts가 생기면
// readRaw/writeRaw를 storage 모듈로 교체한다. 값 형식(JSON 문자열)은 그대로 유지한다.
import {
  DARK_QUERY,
  DEFAULT_THEME,
  THEME_STORAGE_KEY,
  parseThemePreference,
  resolveTheme,
  type ResolvedTheme,
  type ThemePreference,
} from "./theme";

function readRaw(): string | null {
  try {
    return window.localStorage.getItem(THEME_STORAGE_KEY);
  } catch {
    return null;
  }
}

function writeRaw(value: string): void {
  try {
    window.localStorage.setItem(THEME_STORAGE_KEY, value);
  } catch {
    // 시크릿 모드·용량 초과·차단: 저장만 조용히 실패한다 (§11.1)
  }
}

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
