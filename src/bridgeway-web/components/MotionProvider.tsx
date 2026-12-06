"use client";

import { MotionConfig } from "motion/react";
import { useSyncExternalStore, type ReactNode } from "react";

const motionQuery = "(prefers-reduced-motion: reduce)";

function subscribe(listener: () => void) {
  const query = window.matchMedia(motionQuery);
  query.addEventListener("change", listener);
  return () => query.removeEventListener("change", listener);
}

function getPreference() {
  return window.matchMedia(motionQuery).matches;
}

function getServerPreference() {
  return false;
}

export function useReducedMotionPreference() {
  return useSyncExternalStore(subscribe, getPreference, getServerPreference);
}

export default function MotionProvider({ children }: { children: ReactNode }) {
  return <MotionConfig reducedMotion="user">{children}</MotionConfig>;
}
