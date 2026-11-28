"use client";

import { useEffect, useState } from "react";
import { getElapsedMs, subscribe } from "@/state/store";
import { describeElapsed, formatElapsed } from "./format";
import styles from "./Game.module.css";

/** 경과 시간 표시. 매초 바뀌므로 이 컴포넌트만 다시 그린다(보드는 그대로) */
export function Timer({ running }: { running: boolean }) {
  const [ms, setMs] = useState(0);

  useEffect(() => {
    const update = () => setMs(getElapsedMs());
    update();
    // 정지·초기화·새 퍼즐 등 store 변화도 바로 반영한다
    const unsubscribe = subscribe(update);
    if (!running) return unsubscribe;
    const id = setInterval(update, 250);
    return () => {
      clearInterval(id);
      unsubscribe();
    };
  }, [running]);

  return (
    <time className={styles.timer} aria-label={`경과 시간 ${describeElapsed(ms)}`}>
      {formatElapsed(ms)}
    </time>
  );
}
