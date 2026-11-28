// 시드 기반 난수 (AGENTS.md §5.2). 같은 시드 → 같은 수열 → 같은 퍼즐.
// mulberry32: 32비트 상태, 빠르고 퍼즐 생성 용도로 충분한 품질.
// 알고리즘을 바꾸면 같은 시드의 결과가 달라지므로 generatorVersion을 올려야 한다.

export interface Rng {
  /** [0, 1) 실수 */
  next(): number;
  /** [0, 2^32) 부호 없는 32비트 정수 */
  nextUint32(): number;
  /** [min, max] 정수 (양 끝 포함) */
  int(min: number, max: number): number;
  /** 배열에서 하나 선택. 빈 배열이면 예외 */
  pick<T>(items: readonly T[]): T;
  /** 배열을 제자리에서 섞는다 (Fisher–Yates). 같은 배열을 반환 */
  shuffle<T>(items: T[]): T[];
  /** 현재 내부 상태. createRng(state)로 이어서 재현할 수 있다 */
  readonly state: number;
}

/** 시드를 부호 없는 32비트 정수로 정규화 */
export function normalizeSeed(seed: number): number {
  if (!Number.isFinite(seed)) throw new RangeError(`잘못된 시드: ${seed}`);
  return Math.trunc(seed) >>> 0;
}

export function createRng(seed: number): Rng {
  let s = normalizeSeed(seed);

  const nextUint32 = (): number => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return (t ^ (t >>> 14)) >>> 0;
  };

  const next = (): number => nextUint32() / 4294967296;

  const int = (min: number, max: number): number => {
    if (!Number.isInteger(min) || !Number.isInteger(max) || max < min) {
      throw new RangeError(`잘못된 범위: [${min}, ${max}]`);
    }
    return min + Math.floor(next() * (max - min + 1));
  };

  return {
    next,
    nextUint32,
    int,
    pick<T>(items: readonly T[]): T {
      if (items.length === 0) throw new RangeError("빈 배열에서 선택할 수 없습니다");
      return items[int(0, items.length - 1)];
    },
    shuffle<T>(items: T[]): T[] {
      for (let i = items.length - 1; i > 0; i--) {
        const j = int(0, i);
        const tmp = items[i];
        items[i] = items[j];
        items[j] = tmp;
      }
      return items;
    },
    get state() {
      return s;
    },
  };
}
