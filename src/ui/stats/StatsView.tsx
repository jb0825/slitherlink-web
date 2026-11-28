"use client";

import { useGameStore } from "@/ui/game/useGameStore";
import { DIFFICULTY_LABEL } from "@/ui/game/format";
import appStyles from "@/ui/app/App.module.css";
import styles from "./StatsView.module.css";
import { summarizeStats } from "./stats";

/**
 * 통계 화면 (§12.1): 전체 요약(총 플레이·클리어) + 크기·난이도별 플레이·클리어 횟수.
 * 표에는 활성 크기만 보인다. 모바일(767px 이하)에서는 표 대신 크기별 카드로 보여준다.
 */
export function StatsView() {
  const { stats } = useGameStore();
  const { total, groups } = summarizeStats(stats);

  return (
    <section className={styles.stats} aria-labelledby="stats-heading">
      <h2 id="stats-heading" className={appStyles.viewTitle}>
        통계
      </h2>

      <dl className={styles.summary} aria-label="전체 요약">
        <div className={styles.tile}>
          <dt className={styles.tileLabel}>총 플레이</dt>
          <dd className={styles.tileValue}>{total.played}</dd>
        </div>
        <div className={styles.tile}>
          <dt className={styles.tileLabel}>총 클리어</dt>
          <dd className={styles.tileValue}>{total.cleared}</dd>
        </div>
      </dl>

      {/* 데스크톱: 크기별로 행을 묶은 표 */}
      <table className={styles.table}>
        <caption className={styles.caption}>크기·난이도별 기록</caption>
        <thead>
          <tr>
            <th scope="col">크기</th>
            <th scope="col">난이도</th>
            <th scope="col" className={styles.num}>
              플레이
            </th>
            <th scope="col" className={styles.num}>
              클리어
            </th>
          </tr>
        </thead>
        {groups.map((g) => (
          <tbody key={g.size} className={styles.group}>
            {g.rows.map((row, i) => (
              <tr key={row.difficulty}>
                {i === 0 && (
                  <th scope="rowgroup" rowSpan={g.rows.length} className={styles.size}>
                    {g.size}×{g.size}
                  </th>
                )}
                <td>{DIFFICULTY_LABEL[row.difficulty]}</td>
                <td className={styles.num}>{row.counts.played}</td>
                <td className={styles.num}>{row.counts.cleared}</td>
              </tr>
            ))}
          </tbody>
        ))}
      </table>

      {/* 모바일: 크기별 카드 */}
      <ul className={styles.cards} aria-label="크기·난이도별 기록">
        {groups.map((g) => (
          <li key={g.size} className={styles.card}>
            <h3 className={styles.cardTitle}>
              {g.size}×{g.size}
            </h3>
            <dl className={styles.cardRows}>
              {g.rows.map((row) => (
                <div key={row.difficulty} className={styles.cardRow}>
                  <dt className={styles.cardLabel}>{DIFFICULTY_LABEL[row.difficulty]}</dt>
                  <dd className={styles.cardValue}>
                    플레이 <span className={styles.numValue}>{row.counts.played}</span> · 클리어{" "}
                    <span className={styles.numValue}>{row.counts.cleared}</span>
                  </dd>
                </div>
              ))}
            </dl>
          </li>
        ))}
      </ul>
    </section>
  );
}
