// localStorage 래퍼 (AGENTS.md §11.1). 저장소 접근은 반드시 이 모듈을 거친다.
//
// - 서버 렌더(정적 export 빌드) 중에는 window가 없으므로 아무 것도 하지 않는다.
// - 모든 읽기/쓰기는 try/catch로 감싼다. 시크릿 모드·용량 초과·차단 시 저장만 조용히 실패하고
//   읽기는 "없음"(null)으로 취급한다.
// - 키에 스키마 버전을 넣는다. 다른 버전 키의 데이터는 읽지 않고 지운다(purgeOtherVersions).
// - 나중에 IndexedDB로 바꿀 때 이 모듈의 함수 시그니처만 유지하면 된다.

export const STORAGE_PREFIX = "slitherlink:";
export const SCHEMA_VERSION = "v1";

const key = (name: string) => `${STORAGE_PREFIX}${SCHEMA_VERSION}:${name}`;

/** 저장 키 (§11.2) */
export const STORAGE_KEYS = {
  current: key("current"),
  settings: key("settings"),
  theme: key("theme"),
  stats: key("stats"),
  served: key("served"),
} as const;

export type StorageKey = (typeof STORAGE_KEYS)[keyof typeof STORAGE_KEYS];

/** localStorage 중 이 모듈이 쓰는 부분 */
export interface StorageBackend {
  readonly length: number;
  key(index: number): string | null;
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

// 테스트용 백엔드 주입. undefined = 실제 환경(window.localStorage), null = 저장소 없음
let override: StorageBackend | null | undefined;

/** 테스트 전용: 저장소 백엔드를 바꾼다. undefined를 주면 실제 환경으로 되돌린다. */
export function setStorageBackendForTests(backend: StorageBackend | null | undefined): void {
  override = backend;
}

function backend(): StorageBackend | null {
  if (override !== undefined) return override;
  if (typeof window === "undefined") return null;
  try {
    // 일부 브라우저는 저장소가 차단되면 localStorage 속성 접근 자체에서 예외를 던진다.
    return window.localStorage;
  } catch {
    return null;
  }
}

/** 원시 문자열 읽기. 없거나 접근 불가면 null */
export function readRaw(storageKey: StorageKey): string | null {
  try {
    return backend()?.getItem(storageKey) ?? null;
  } catch {
    return null;
  }
}

/** 원시 문자열 쓰기. 성공 여부를 돌려주지만 호출하는 쪽은 무시해도 된다. */
export function writeRaw(storageKey: StorageKey, value: string): boolean {
  try {
    const b = backend();
    if (!b) return false;
    b.setItem(storageKey, value);
    return true;
  } catch {
    return false;
  }
}

export function removeKey(storageKey: StorageKey): void {
  try {
    backend()?.removeItem(storageKey);
  } catch {
    // 조용히 무시
  }
}

/**
 * JSON 읽기. parse가 null을 돌려주면(형식 불일치) 손상 데이터로 보고 지운다.
 * JSON 문법 오류도 손상으로 취급한다.
 */
export function readJSON<T>(storageKey: StorageKey, parse: (value: unknown) => T | null): T | null {
  const raw = readRaw(storageKey);
  if (raw == null) return null;
  let parsed: T | null;
  try {
    parsed = parse(JSON.parse(raw));
  } catch {
    parsed = null;
  }
  if (parsed == null) removeKey(storageKey);
  return parsed;
}

export function writeJSON(storageKey: StorageKey, value: unknown): boolean {
  let text: string;
  try {
    text = JSON.stringify(value);
  } catch {
    return false;
  }
  return writeRaw(storageKey, text);
}

/** 현재 스키마 버전이 아닌 `slitherlink:*` 키를 모두 지운다. 앱 시작 시 한 번 호출한다. */
export function purgeOtherVersions(): void {
  try {
    const b = backend();
    if (!b) return;
    const current = `${STORAGE_PREFIX}${SCHEMA_VERSION}:`;
    const stale: string[] = [];
    for (let i = 0; i < b.length; i++) {
      const k = b.key(i);
      if (k != null && k.startsWith(STORAGE_PREFIX) && !k.startsWith(current)) stale.push(k);
    }
    for (const k of stale) b.removeItem(k);
  } catch {
    // 조용히 무시
  }
}
