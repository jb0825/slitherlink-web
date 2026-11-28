"use client";

import { useEffect, useState } from "react";
import { Game } from "@/ui/game/Game";
import { useGameController } from "@/ui/game/useGameController";
import { HelpView } from "@/ui/help/HelpView";
import { StatsView } from "@/ui/stats/StatsView";
import { Sidebar, type View } from "./Sidebar";
import styles from "./App.module.css";

/**
 * 사이드바 상태 (768px 이상에서만 쓴다). auto는 기본 펼침.
 * 모바일(767px 이하)에서는 사이드바가 상단 바가 되어 접기/펼치기가 없다 (App.module.css).
 */
export type SidebarState = "auto" | "expanded" | "collapsed";

/** 접기/펼치기 버튼을 눌렀을 때 다음 상태 */
export function toggleSidebar(state: SidebarState): SidebarState {
  return state === "collapsed" ? "expanded" : "collapsed";
}

/**
 * 앱 셸 (클라이언트 전용): 사이드바(모바일은 상단 바) + 본문(게임·통계·도움말 중 하나).
 * 게임 화면은 통계·도움말을 보는 동안에도 마운트해 두어 준비 중인 요청·보드 상태를 잃지 않는다.
 * 통계·도움말 화면에 있는 동안 타이머는 멈춘다 (§3.10, §12.1).
 */
export function App() {
  const [view, setView] = useState<View>("game");
  const [sidebar, setSidebar] = useState<SidebarState>("auto");
  const c = useGameController({ view });

  // 첫 퍼즐을 복원·준비하기 전에는 전환 애니메이션을 끈다. 기본값 → 저장된 값으로 바뀌는 첫 화면이
  // 미끄러지지 않게 하고, 그다음 프레임부터 켠다.
  const [ready, setReady] = useState(false);
  const initPending = c.init.kind === "pending";
  useEffect(() => {
    if (initPending) return;
    let id = requestAnimationFrame(() => {
      id = requestAnimationFrame(() => setReady(true));
    });
    return () => cancelAnimationFrame(id);
  }, [initPending]);

  return (
    <div
      className={styles.app}
      data-sidebar={sidebar === "auto" ? undefined : sidebar}
      data-ready={ready || undefined}
    >
      <Sidebar
        view={view}
        activeSize={c.game || c.loading ? c.shown.size : null}
        disabled={!c.game && c.init.kind === "pending"}
        onSelectSize={(n) => {
          setView("game");
          c.selectSize(n);
        }}
        onSelectStats={() => setView("stats")}
        onSelectHelp={() => setView("help")}
        onToggle={() => setSidebar(toggleSidebar)}
      />

      <main className={styles.main}>
        <div hidden={view !== "game"}>
          <Game controller={c} />
        </div>
        {view === "stats" && <StatsView />}
        {view === "help" && <HelpView />}
      </main>
    </div>
  );
}
