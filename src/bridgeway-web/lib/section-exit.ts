"use client";

import { useCallback, useEffect, useState } from "react";
import { useReducedMotionPreference } from "./reduced-motion";

export const sectionExitMs = 150;

/**
 * Lets the section on screen blur out before the next one mounts.
 *
 * Navigation updates right away (pass `value` to the menu), while `shown` keeps
 * the previous section for a moment so its exit can play. Only changes armed
 * with `armExit` in the same event animate: first load, history restores and
 * reduced motion switch at once.
 */
export function useSectionExit<T>(value: T) {
  const reduced = useReducedMotionPreference();
  const [tracked, setTracked] = useState(value);
  const [shown, setShown] = useState(value);
  const [armed, setArmed] = useState(false);
  if (!Object.is(tracked, value)) {
    setTracked(value);
    if (!armed || reduced) setShown(value);
    setArmed(false);
  }
  const leaving = !Object.is(shown, value);
  useEffect(() => {
    if (!leaving) return;
    const timer = window.setTimeout(() => setShown(value), sectionExitMs);
    return () => window.clearTimeout(timer);
  }, [leaving, value]);
  const armExit = useCallback(() => setArmed(true), []);
  return { shown, leaving, armExit };
}
