"use client";

import { useSyncExternalStore } from "react";

// Kept apart from the animation library so public pages can read the setting without loading it.
const motionQuery = "(prefers-reduced-motion: reduce)";

function subscribe(listener: () => void) {
  const query = window.matchMedia(motionQuery);
  query.addEventListener("change", listener);
  return () => query.removeEventListener("change", listener);
}

export function useReducedMotionPreference() {
  return useSyncExternalStore(subscribe, () => window.matchMedia(motionQuery).matches, () => false);
}
