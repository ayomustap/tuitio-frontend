// Pure helpers for keyboard focus trapping inside modal dialogs. Kept free of
// React so Tab/Shift+Tab wrap-around can be unit-tested directly.

export const FOCUSABLE_SELECTOR = [
  "a[href]",
  "area[href]",
  "button:not([disabled])",
  "input:not([disabled]):not([type='hidden'])",
  "select:not([disabled])",
  "textarea:not([disabled])",
  "iframe",
  "object",
  "embed",
  "[contenteditable='true']",
  "[tabindex]:not([tabindex='-1'])",
].join(",");

/// Returns the next focusable index, wrapping at both ends. Returns -1 when
/// the container has no focusable elements. A negative `currentIndex` means
/// focus is not inside the trap yet: forward Tab picks the first element and
/// backward Tab picks the last.
export function nextFocusIndex(
  currentIndex: number,
  count: number,
  backwards: boolean,
): number {
  if (count <= 0) return -1;
  if (currentIndex < 0) return backwards ? count - 1 : 0;
  const delta = backwards ? -1 : 1;
  return (currentIndex + delta + count) % count;
}

/// Lists the keyboard-focusable elements inside a container in DOM order.
export function getFocusableElements(container: HTMLElement): HTMLElement[] {
  return Array.from(container.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR)).filter(
    (element) =>
      !element.hasAttribute("disabled") &&
      element.getAttribute("aria-hidden") !== "true" &&
      element.tabIndex !== -1,
  );
}
