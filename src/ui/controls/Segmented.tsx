"use client";

import type { CSSProperties, ReactNode } from "react";
import buttonStyles from "./Button.module.css";
import styles from "./Segmented.module.css";

export interface SegmentedOption<T extends string | number> {
  readonly value: T;
  readonly label: string;
  readonly icon?: ReactNode;
  /** 화면 글자만으로 뜻이 모자랄 때 스크린 리더용 이름 (예: 아이콘 X + "그리기" → "X 그리기") */
  readonly ariaLabel?: string;
}

/**
 * 분할 토글 (라디오 그룹). 입력 모드·난이도·테마 선택이 함께 쓴다 (§10.4).
 * 선택 표시(thumb)는 하나의 요소가 선택지 사이를 부드럽게 미끄러진다. 라디오라서 방향키로도 바꿀 수 있다.
 * 선택지는 같은 폭(1fr)이라 thumb 위치를 순번만으로 계산한다.
 */
export function Segmented<T extends string | number>({
  name,
  legend,
  options,
  value,
  onChange,
  disabled = false,
  compact = false,
  responsive = false,
  className,
}: {
  /** 라디오 name. 페이지 안에서 고유해야 한다 */
  name: string;
  /** 스크린 리더용 그룹 이름 (화면에는 숨김) */
  legend: string;
  options: readonly SegmentedOption<T>[];
  value: T;
  onChange: (value: T) => void;
  disabled?: boolean;
  /** 좁은 자리용으로 선택지 좌우 여백을 줄인다 */
  compact?: boolean;
  /**
   * 모바일에서 작게: 767px 이하는 글자 --font-xs·여백 축소, 조작 바 폭 335px 이하는 아이콘만(글자는 aria-label·title로).
   * 아이콘이 있는 선택지에만 쓴다 (하단 조작 바의 입력 모드 토글)
   */
  responsive?: boolean;
  className?: string;
}) {
  const index = options.findIndex((o) => o.value === value);
  const style = { "--count": options.length, "--index": Math.max(0, index) } as CSSProperties;
  return (
    <fieldset
      className={`${styles.group} ${compact ? styles.compact : ""} ${responsive ? styles.responsive : ""} ${className ?? ""}`}
      disabled={disabled}
      style={style}
      data-empty={index < 0 || undefined}
    >
      <legend className={styles.legend}>{legend}</legend>
      <span className={styles.thumb} aria-hidden="true" />
      {options.map((o) => (
        <label
          key={o.value}
          className={styles.option}
          title={responsive ? (o.ariaLabel ?? o.label) : undefined}
        >
          <input
            className={styles.input}
            type="radio"
            name={name}
            value={o.value}
            checked={value === o.value}
            // 글자가 숨을 수 있는 responsive에서는 이름을 늘 aria-label로 준다
            aria-label={o.ariaLabel ?? (responsive ? o.label : undefined)}
            onChange={() => onChange(o.value)}
          />
          <span className={styles.label}>
            {o.icon && <span className={buttonStyles.icon}>{o.icon}</span>}
            <span className={styles.text}>{o.label}</span>
          </span>
        </label>
      ))}
    </fieldset>
  );
}
