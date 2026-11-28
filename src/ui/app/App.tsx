"use client";

import { useEffect, useState } from "react";
import { ConfirmDialog } from "@/ui/dialog/ConfirmDialog";
import { CONFIRM_COPY } from "@/ui/game/confirmCopy";
import { Game } from "@/ui/game/Game";
import { useGameController } from "@/ui/game/useGameController";
import { StatsView } from "@/ui/stats/StatsView";
import { Sidebar, type View } from "./Sidebar";
import styles from "./App.module.css";

/** 이 폭 이하에서는 사이드바가 기본으로 접히고, 펼치면 본문 위에 뜬다 (App.module.css와 같은 값) */
export const MOBILE_QUERY = "(max-width: 767px)";

/** 사이드바 상태. auto는 화면 폭을 따른다(데스크톱 펼침, 모바일 접힘) */
export type SidebarState = "auto" | "expanded" | "collapsed";

/** 접기/펼치기 버튼을 눌렀을 때 다음 상태 */
export function toggleSidebar(state: SidebarState, mobile: boolean): SidebarState {
  const collapsed = state === "collapsed" || (state === "auto" && mobile);
  if (!collapsed) return mobile ? "auto" : "collapsed";
  return "expanded";
}

function isMobile(): boolean {
  return typeof window !== "undefined" && window.matchMedia(MOBILE_QUERY).matches;
}

/**
 * 앱 셸 (클라이언트 전용): 좌측 사이드바 + 본문(게임 또는 통계).
 * 게임 화면은 통계를 보는 동안에도 마운트해 두어 준비 중인 요청·보드 상태를 잃지 않는다.
 * 통계 화면에 있는 동안 타이머는 멈춘다 (§12.1).
 */
export function App() {
  const [view, setView] = useState<View>("game");
  const [sidebar, setSidebar] = useState<SidebarState>("auto");
  const c = useGameController({ active: view === "game" });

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

  // 모바일에서는 메뉴를 고르면 펼친 사이드바를 닫는다
  const closeOnMobile = () => {
    if (isMobile()) setSidebar("auto");
  };

  const copy = CONFIRM_COPY[c.confirm?.kind ?? "reveal"];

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
          closeOnMobile();
        }}
        onSelectStats={() => {
          setView("stats");
          closeOnMobile();
        }}
        onToggle={() => setSidebar((s) => toggleSidebar(s, isMobile()))}
      />
      {/* 모바일에서 펼친 사이드바 바깥을 누르면 닫는다 */}
      <button
        type="button"
        className={styles.scrim}
        aria-label="메뉴 닫기"
        tabIndex={-1}
        onClick={() => setSidebar("auto")}
      />

      <main className={styles.main}>
        <div hidden={view !== "game"}>
          <Game controller={c} />
        </div>
        {view === "stats" && <StatsView />}
      </main>

      <ConfirmDialog
        open={c.confirm != null}
        title={copy.title}
        description={copy.description}
        confirmLabel={copy.confirmLabel}
        danger={copy.danger}
        onConfirm={c.confirmNow}
        onCancel={c.cancelConfirm}
      />
    </div>
  );
}
