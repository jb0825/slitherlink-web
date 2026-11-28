import type { StorageBackend } from "@/state/storage";

/** Map 기반 가짜 localStorage */
export class MemoryStorage implements StorageBackend {
  readonly data = new Map<string, string>();
  get length() {
    return this.data.size;
  }
  key(i: number) {
    return [...this.data.keys()][i] ?? null;
  }
  getItem(k: string) {
    return this.data.get(k) ?? null;
  }
  setItem(k: string, v: string) {
    this.data.set(k, String(v));
  }
  removeItem(k: string) {
    this.data.delete(k);
  }
}

/** 모든 접근에서 예외를 던지는 저장소 (시크릿 모드·차단 흉내) */
export class ThrowingStorage implements StorageBackend {
  get length(): number {
    throw new Error("SecurityError");
  }
  key(): string | null {
    throw new Error("SecurityError");
  }
  getItem(): string | null {
    throw new Error("SecurityError");
  }
  setItem(): void {
    throw new Error("QuotaExceededError");
  }
  removeItem(): void {
    throw new Error("SecurityError");
  }
}
