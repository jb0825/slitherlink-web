"use client";

import { useEffect, useId, useRef, type MouseEvent, type SyntheticEvent } from "react";
import buttonStyles from "@/ui/controls/Button.module.css";
import styles from "./ConfirmDialog.module.css";

export interface ConfirmDialogProps {
  open: boolean;
  title: string;
  description?: string;
  confirmLabel: string;
  cancelLabel?: string;
  /** 정답 보기·초기화처럼 되돌릴 수 없는 동작이면 true (§3.5: --color-clue-error 계열) */
  danger?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

/**
 * 공용 확인 대화상자 (AGENTS.md §3.5). window.confirm() 대신 사용한다.
 * - <dialog> + showModal(): 포커스 가두기·배경 비활성화는 브라우저가 처리한다.
 * - 첫 포커스는 "취소" (Enter 실수로 위험 동작이 실행되지 않게)
 * - Esc · 배경 클릭 = 취소
 */
export function ConfirmDialog({
  open,
  title,
  description,
  confirmLabel,
  cancelLabel = "취소",
  danger = false,
  onConfirm,
  onCancel,
}: ConfirmDialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const cancelRef = useRef<HTMLButtonElement>(null);
  const titleId = useId();
  const descId = useId();

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) {
      dialog.showModal();
      cancelRef.current?.focus();
    } else if (!open && dialog.open) {
      dialog.close();
    }
  }, [open]);

  // Esc: 브라우저 기본 닫기를 막고 부모 상태로 닫는다(open prop과 실제 상태가 어긋나지 않게)
  const handleCancelEvent = (e: SyntheticEvent<HTMLDialogElement>) => {
    e.preventDefault();
    onCancel();
  };

  // 배경(::backdrop) 클릭은 <dialog> 자신을 target으로 한다. 테두리 클릭도 같은 target이므로
  // 좌표가 상자 바깥일 때만 취소로 본다.
  const handleClick = (e: MouseEvent<HTMLDialogElement>) => {
    if (e.target !== e.currentTarget) return;
    const r = e.currentTarget.getBoundingClientRect();
    const inside =
      e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom;
    if (!inside) onCancel();
  };

  return (
    <dialog
      ref={dialogRef}
      className={styles.dialog}
      aria-labelledby={titleId}
      aria-describedby={description ? descId : undefined}
      onCancel={handleCancelEvent}
      onClick={handleClick}
    >
      <div className={styles.panel}>
        <h2 id={titleId} className={styles.title}>
          {title}
        </h2>
        {description && (
          <p id={descId} className={styles.description}>
            {description}
          </p>
        )}
        <div className={styles.actions}>
          <button ref={cancelRef} type="button" className={buttonStyles.button} onClick={onCancel}>
            {cancelLabel}
          </button>
          <button
            type="button"
            className={`${buttonStyles.button} ${danger ? buttonStyles.danger : buttonStyles.primary}`}
            onClick={onConfirm}
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </dialog>
  );
}
