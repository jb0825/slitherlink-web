// 문제 공급 (AGENTS.md §5.5). store.initGame·새 문제 버튼이 쓰는 PuzzleProvider를 만든다.
//
// 순서: 크기별 설정(config.ts의 source)에 따라
//   1) 사전 생성 묶음(public/packs/<N>-<difficulty>.json)에서 아직 내지 않은 문제를 무작위로 하나 꺼낸다
//   2) 묶음이 없거나 소진되면 Worker에서 새로 생성한다
//   3) 런타임 생성을 쓰지 않는 크기는 묶음이 소진되면 출제 이력을 비우고 처음부터 다시 쓴다
//
// 출제 이력(slitherlink:v1:served): 크기·난이도별로 이미 낸 "묶음" 문제의 id 목록.
// 묶음 크기만큼만 쌓이므로 저장 용량이 묶음 크기로 묶인다. 런타임 생성 문제는 2^32 범위의 무작위 시드라
// 겹칠 일이 사실상 없어 이력에 넣지 않고, 대신 묶음·이력에 있는 시드는 다시 뽑는다.
//
// 유일해 보장(§5.1): 묶음은 빌드/CI의 verify-pack이 전부 재검증하고, 런타임 생성은 generatePuzzle의
// 최종 검증을 통과한 것만 Worker가 돌려준다. 여기서는 묶음 파일의 형식만 확인한다.

import { puzzleSource, type PuzzleSourceConfig } from "@/core/config";
import { puzzleId } from "@/core/generator";
import { packFileName, parsePack, type PuzzlePack } from "@/core/pack";
import type { Difficulty, Puzzle } from "@/core/types";
import { createGeneratorClient, type GeneratorClient } from "@/worker/client";
import { STORAGE_KEYS, readJSON, writeJSON } from "./storage";

/** 묶음 파일 URL 경로 (정적 export의 public/ 루트 기준) */
export const PACK_BASE_URL = "/packs/";

export type PuzzleOrigin = "pack" | "runtime";

export interface SuppliedPuzzle {
  readonly puzzle: Puzzle;
  readonly origin: PuzzleOrigin;
}

export interface SupplyOptions {
  /** 런타임 생성 취소용 (§5.4 생성 중 취소 버튼) */
  readonly signal?: AbortSignal;
}

export interface SupplyDeps {
  /** 묶음 JSON을 읽는다. 파일이 없으면 null. 네트워크 오류는 예외 */
  loadPack(size: number, difficulty: Difficulty): Promise<unknown>;
  /** Worker 생성. 검증을 통과한 퍼즐만 돌려줘야 한다 */
  generate(
    size: number,
    difficulty: Difficulty,
    seed: number,
    options: SupplyOptions,
  ): Promise<Puzzle>;
  /** [0, 1) 난수 (묶음에서 고르기·시드 뽑기) */
  random(): number;
  /** 크기별 공급 방식. 기본값은 config.ts의 puzzleSource */
  source?: (size: number) => PuzzleSourceConfig;
}

export interface PuzzleSupply {
  next(size: number, difficulty: Difficulty, options?: SupplyOptions): Promise<SuppliedPuzzle>;
  /** store.initGame 등에 넘기는 형태 */
  provide(size: number, difficulty: Difficulty, options?: SupplyOptions): Promise<Puzzle>;
}

// ---------------------------------------------------------------------------
// 출제 이력

type ServedHistory = Record<string, string[]>;

const bucket = (size: number, difficulty: Difficulty) => `${size}-${difficulty}`;

export function parseServed(value: unknown): ServedHistory | null {
  if (typeof value !== "object" || value === null || Array.isArray(value)) return null;
  const out: ServedHistory = {};
  for (const [k, ids] of Object.entries(value)) {
    if (!Array.isArray(ids) || !ids.every((id) => typeof id === "string")) return null;
    out[k] = [...ids];
  }
  return out;
}

function readServed(): ServedHistory {
  return readJSON(STORAGE_KEYS.served, parseServed) ?? {};
}

// ---------------------------------------------------------------------------

export function createPuzzleSupply(deps: SupplyDeps): PuzzleSupply {
  // 성공(파일 없음 포함)한 묶음만 캐시한다. 네트워크 오류는 다음 요청 때 다시 시도한다
  const packs = new Map<string, Promise<PuzzlePack | null>>();

  const loadPack = (size: number, difficulty: Difficulty): Promise<PuzzlePack | null> => {
    const key = bucket(size, difficulty);
    let p = packs.get(key);
    if (!p) {
      p = deps.loadPack(size, difficulty).then(
        (data) => (data == null ? null : parsePack(data, size, difficulty)),
        () => {
          packs.delete(key);
          return null;
        },
      );
      packs.set(key, p);
    }
    return p;
  };

  const takeFromPack = (
    pack: PuzzlePack,
    size: number,
    difficulty: Difficulty,
    allowRestart: boolean,
  ): Puzzle | null => {
    if (pack.puzzles.length === 0) return null;
    const key = bucket(size, difficulty);
    const history = readServed();
    let served = new Set(history[key] ?? []);
    let unserved = pack.puzzles.filter((p) => !served.has(p.id));
    if (unserved.length === 0) {
      if (!allowRestart) return null;
      served = new Set();
      unserved = [...pack.puzzles];
    }
    const puzzle = unserved[Math.floor(deps.random() * unserved.length)];
    // 묶음에 더는 없는 id(묶음을 다시 만든 경우)는 이력에서 정리한다
    const packIds = new Set(pack.puzzles.map((p) => p.id));
    served.add(puzzle.id);
    history[key] = [...served].filter((id) => packIds.has(id));
    writeJSON(STORAGE_KEYS.served, history);
    return puzzle;
  };

  const randomSeed = (taken: ReadonlySet<string>, size: number, difficulty: Difficulty) => {
    for (;;) {
      const seed = Math.floor(deps.random() * 0x1_0000_0000) >>> 0;
      if (!taken.has(puzzleId(size, difficulty, seed))) return seed;
    }
  };

  const next: PuzzleSupply["next"] = async (size, difficulty, options = {}) => {
    const source = (deps.source ?? puzzleSource)(size);
    const pack = source.pack ? await loadPack(size, difficulty) : null;
    options.signal?.throwIfAborted();
    if (pack) {
      const puzzle = takeFromPack(pack, size, difficulty, !source.runtime);
      if (puzzle) return { puzzle, origin: "pack" };
    }
    if (!source.runtime) {
      throw new Error(`${size}×${size} ${difficulty} 문제 묶음을 불러오지 못했습니다`);
    }
    const taken = new Set([
      ...(pack?.puzzles.map((p) => p.id) ?? []),
      ...(readServed()[bucket(size, difficulty)] ?? []),
    ]);
    const seed = randomSeed(taken, size, difficulty);
    return { puzzle: await deps.generate(size, difficulty, seed, options), origin: "runtime" };
  };

  return {
    next,
    provide: async (size, difficulty, options) => (await next(size, difficulty, options)).puzzle,
  };
}

// ---------------------------------------------------------------------------
// 브라우저 기본 공급자 (클라이언트에서만 호출)

/** fetch로 묶음을 읽는다. 404면 null */
export async function fetchPack(size: number, difficulty: Difficulty): Promise<unknown> {
  const res = await fetch(`${PACK_BASE_URL}${packFileName(size, difficulty)}`);
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`묶음 요청 실패: ${res.status}`);
  return res.json();
}

let browserClient: GeneratorClient | null = null;
let browserSupply: PuzzleSupply | null = null;

/** 앱 전체가 함께 쓰는 공급자. 첫 호출 때 만들고, Worker는 첫 런타임 생성 때 만든다 */
export function getPuzzleSupply(): PuzzleSupply {
  browserSupply ??= createPuzzleSupply({
    loadPack: fetchPack,
    generate: async (size, difficulty, seed, { signal }) => {
      browserClient ??= createGeneratorClient();
      return (await browserClient.generate(size, difficulty, seed, { signal })).puzzle;
    },
    random: Math.random,
  });
  return browserSupply;
}
