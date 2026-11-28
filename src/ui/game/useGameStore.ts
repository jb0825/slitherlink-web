"use client";

import { useSyncExternalStore } from "react";
import { getServerSnapshot, getSnapshot, subscribe, type StoreSnapshot } from "@/state/store";

/** 게임 store 구독 (§11.2). 서버 렌더·하이드레이션 중에는 퍼즐 없음(game: null) */
export function useGameStore(): StoreSnapshot {
  return useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
}
