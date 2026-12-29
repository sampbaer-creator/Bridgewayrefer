import type { MouseEvent } from "react";

/** Closes a dialog that slides in from the side, once its exit has played. */
export function closeSidePanel(dialog: HTMLDialogElement | null, reducedMotion: boolean) {
  if (!dialog?.open) return;
  if (reducedMotion || window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
    dialog.close();
    return;
  }
  if (dialog.classList.contains("is-closing")) return;
  dialog.classList.add("is-closing");
  void Promise.allSettled(dialog.getAnimations().map(animation => animation.finished)).then(() => {
    if (dialog.open) dialog.close();
  });
}

/** Clicks on the dimmed page land on the dialog itself, outside its box. */
export function outsideSidePanel(event: MouseEvent<HTMLDialogElement>) {
  const box = event.currentTarget.getBoundingClientRect();
  return event.target === event.currentTarget && (event.clientX < box.left || event.clientX > box.right || event.clientY < box.top || event.clientY > box.bottom);
}
