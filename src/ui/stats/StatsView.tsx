import styles from "@/ui/app/App.module.css";

/**
 * 통계 화면 (§12.1). 집계와 표는 t9에서 채운다. 지금은 사이드바 메뉴와 화면 전환(타이머 일시정지)만 연결한다.
 */
export function StatsView() {
  return (
    <section className={styles.view} aria-labelledby="stats-heading">
      <h2 id="stats-heading" className={styles.viewTitle}>
        통계
      </h2>
      <p className={styles.viewText}>플레이·클리어 기록은 다음 업데이트에서 표시됩니다.</p>
    </section>
  );
}
