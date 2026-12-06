"use client";
import { useEffect, useLayoutEffect, useRef } from "react";

const RETURN_KEY = "bridgeway.return";

// The control a person last pressed or focused. Overlays return focus here
// when they close, even if that control was disabled while its request ran.
let lastControl: HTMLElement | null = null;
if (typeof document !== "undefined") {
  const track = (event: Event) => {
    const control = (event.target as Element | null)?.closest?.("button, a[href], input, select, textarea, summary, [tabindex]");
    if (control instanceof HTMLElement && !control.closest("dialog")) lastControl = control;
  };
  document.addEventListener("pointerdown", track, true);
  document.addEventListener("focusin", track, true);
}

/** Returns the element focus should go back to when an overlay closes. */
export function captureReturnFocus(): HTMLElement | null {
  const active = document.activeElement;
  if (active instanceof HTMLElement && active !== document.body && !active.closest("dialog")) return active;
  return lastControl;
}

/** Moves focus back after an overlay closes, once the opener is enabled again. */
export function returnFocus(target: HTMLElement | null) {
  if (!target) return;
  const attempt = (tries: number) => {
    if (!target.isConnected) return;
    if ((target as HTMLButtonElement).disabled && tries > 0) { requestAnimationFrame(() => attempt(tries - 1)); return; }
    target.focus({ preventScroll: true });
  };
  requestAnimationFrame(() => attempt(30));
}

/** Remember the current dashboard location so sign-in can return to it. */
export function rememberReturn() {
  try {
    sessionStorage.setItem(RETURN_KEY, window.location.pathname + window.location.hash);
  } catch {
    // Storage can be unavailable; sign-in still lands on the dashboard.
  }
}

/**
 * After sign-in lands on a dashboard without a hash, restore the section the
 * user was on. Only same-origin locations on the same dashboard are restored.
 */
export function restoreReturn(pathname: string) {
  try {
    const saved = sessionStorage.getItem(RETURN_KEY);
    if (!saved) return;
    sessionStorage.removeItem(RETURN_KEY);
    const target = new URL(saved, window.location.origin);
    if (target.origin !== window.location.origin || target.pathname !== pathname || !target.hash || window.location.hash) return;
    window.history.replaceState(window.history.state, "", pathname + window.location.search + target.hash);
  } catch {
    // Ignore malformed or unavailable storage.
  }
}

/**
 * Give an overlay its own browser history entry: Back closes it, and closing
 * it from the page removes the entry so Back keeps its usual meaning.
 */
export function useHistoryDismiss(open: boolean, close: () => void) {
  const closeRef = useRef(close);
  useEffect(() => { closeRef.current = close; }, [close]);
  // Layout effect: the entry exists before the overlay is painted, so an
  // immediate Back closes the overlay instead of leaving the page.
  useLayoutEffect(() => {
    if (!open) return;
    const opener = captureReturnFocus();
    const marker = Math.random().toString(36).slice(2);
    window.history.pushState({ ...(window.history.state ?? {}), bwOverlay: marker }, "", window.location.href);
    let popped = false;
    const onPop = () => {
      if (window.history.state?.bwOverlay === marker) return;
      popped = true;
      closeRef.current();
    };
    window.addEventListener("popstate", onPop);
    return () => {
      window.removeEventListener("popstate", onPop);
      if (!popped && window.history.state?.bwOverlay === marker) window.history.back();
      returnFocus(opener);
    };
  }, [open]);
}

/** Lets the site header show Sign out only once a dashboard confirms a session. */
export function markSession(state: "checking" | "signed-in" | "signed-out") {
  document.body.dataset.bwSession = state;
}
