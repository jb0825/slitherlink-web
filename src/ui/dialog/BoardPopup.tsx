"use client";

import {
  useEffect,
  useId,
  useRef,
  type KeyboardEvent,
  type MouseEvent,
  type ReactNode,
} from "react";
import buttonStyles from "@/ui/controls/Button.module.css";
import styles from "./BoardPopup.module.css";

export interface PopupAction {
  readonly label: string;
  readonly onClick: () => void;
  readonly disabled?: boolean;
}

export interface BoardPopupProps {
  /** 내용이 바뀔 때마다 달라지는 키. 바뀌면 포커스를 첫 버튼으로 다시 옮긴다 */
  readonly contentKey: string;
  readonly title: string;
  /** 클리어 제목처럼 강조할 때 (--color-clue-cleared, --font-xl) */
  readonly emphasis?: boolean;
  readonly description?: ReactNode;
  /** 보조 동작(취소·닫기). Esc·덮개 클릭도 이 동작이다 */
  readonly secondary?: PopupAction;
  /** 주 동작. danger면 --color-clue-error 계열 (§3.5) */
  readonly primary: PopupAction & { readonly tone?: "primary" | "danger" };
  /** 덮개 클릭·Esc. 보조 동작이 없으면 이것만 쓴다(일시정지 → 계속하기) */
  readonly onDismiss: () => void;
  /** true면 팝업 밖 페이지 전체를 inert로 막는다(확인 팝업). 결과·일시정지 팝업은 보드만 덮는다 */
  readonly modal?: boolean;
  readonly busy?: boolean;
}

/**
 * 보드 팝업 (AGENTS.md §3.5, §10.4). 게임 화면의 모든 팝업(정답 확인·초기화·진행 중 새 게임 확인,
 * 클리어, 정답 확인 완료, 일시정지)이 이 컴포넌트 하나를 같은 자리에서 쓴다. 한 번에 하나만 뜬다.
 * - 보드를 반투명 레이어(--color-overlay)로 덮고 가운데에 카드: 제목 → 설명 → [보조] [주 동작]
 * - 열리거나 내용이 바뀌면 첫 버튼(보조, 없으면 주 동작)에 포커스. Enter 실수로 위험 동작이 실행되지 않게
 * - Esc · 덮개 클릭 = 보조 동작
 * - modal이면 팝업 밖을 inert로 막고, 닫힐 때 원래 포커스로 돌려준다
 */
export function BoardPopup({
  contentKey,
  title,
  emphasis = false,
  description,
  secondary,
  primary,
  onDismiss,
  modal = false,
  busy = false,
}: BoardPopupProps) {
  const layerRef = useRef<HTMLDivElement>(null);
  const firstRef = useRef<HTMLButtonElement>(null);
  const titleId = useId();
  const descId = useId();

  useEffect(() => {
    firstRef.current?.focus();
  }, [contentKey]);

  useEffect(() => {
    const el = layerRef.current;
    if (!modal || !el) return;
    const previous = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const restore = inertOutside(el);
    firstRef.current?.focus();
    return () => {
      restore();
      if (previous?.isConnected && !previous.matches(":disabled")) previous.focus();
    };
  }, [modal]);

  const onKeyDown = (e: KeyboardEvent) => {
    if (e.key !== "Escape") return;
    e.preventDefault();
    onDismiss();
  };

  // 덮개(카드 바깥) 클릭만 닫는다
  const onLayerClick = (e: MouseEvent<HTMLDivElement>) => {
    if (e.target === e.currentTarget) onDismiss();
  };

  return (
    <div ref={layerRef} className={styles.layer} onClick={onLayerClick} onKeyDown={onKeyDown}>
      <div
        className={styles.card}
        role={modal ? "alertdialog" : "dialog"}
        aria-modal={modal || undefined}
        aria-labelledby={titleId}
        aria-describedby={description ? descId : undefined}
        aria-busy={busy || undefined}
      >
        <h2 id={titleId} className={emphasis ? styles.emphasis : styles.title}>
          {title}
        </h2>
        {description && (
          <p id={descId} className={styles.description}>
            {description}
          </p>
        )}
        <div className={styles.actions}>
          {secondary && (
            <button
              ref={firstRef}
              type="button"
              className={buttonStyles.button}
              disabled={secondary.disabled}
              onClick={secondary.onClick}
            >
              {secondary.label}
            </button>
          )}
          <button
            ref={secondary ? undefined : firstRef}
            type="button"
            className={`${buttonStyles.button} ${
              primary.tone === "danger" ? buttonStyles.danger : buttonStyles.primary
            }`}
            disabled={primary.disabled}
            onClick={primary.onClick}
          >
            {primary.label}
          </button>
        </div>
      </div>
    </div>
  );
}

/**
 * el과 그 조상을 뺀 문서 전체를 inert로 만든다(조상마다 형제 요소를 inert).
 * 원래 inert였던 요소는 건드리지 않고, 되돌리는 함수를 돌려준다.
 */
export function inertOutside(el: Element): () => void {
  const changed: HTMLElement[] = [];
  for (let node: Element | null = el; node && node !== document.body; node = node.parentElement) {
    const parent: Element | null = node.parentElement;
    if (!parent) break;
    for (const sibling of Array.from(parent.children)) {
      if (sibling === node || !(sibling instanceof HTMLElement) || sibling.inert) continue;
      sibling.inert = true;
      changed.push(sibling);
    }
  }
  return () => {
    for (const s of changed) s.inert = false;
  };
}
