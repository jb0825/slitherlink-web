// 게임 화면 키보드 단축키 판정 (§3.12). DOM 이벤트 값만 보는 순수 함수.

/** Ctrl+Z 또는 ⌘+Z. Shift·Alt가 함께 눌리면 아니다 */
export function isUndoShortcut(
  e: Pick<KeyboardEvent, "key" | "ctrlKey" | "metaKey" | "shiftKey" | "altKey" | "isComposing">,
): boolean {
  if (e.isComposing || e.shiftKey || e.altKey) return false;
  if (!(e.ctrlKey || e.metaKey)) return false;
  return e.key === "z" || e.key === "Z";
}

/** 입력란·편집 가능한 요소에서 누른 키는 게임 단축키로 쓰지 않는다 */
export function isTypingTarget(target: EventTarget | null): boolean {
  if (typeof HTMLElement === "undefined" || !(target instanceof HTMLElement)) return false;
  return target.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName);
}
