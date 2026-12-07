"use client";
import { useCallback, useEffect, useState } from "react";

const KEY = "bridgeway.backgroundVisibility";
const EVENT = "bridgeway:background-visibility";
export const BACKGROUND_DEFAULT = 40;
export const BACKGROUND_MIN = 0;
export const BACKGROUND_MAX = 100;

function clamp(value: number) {
  return Math.min(BACKGROUND_MAX, Math.max(BACKGROUND_MIN, Math.round(value)));
}

function read(): number {
  try {
    const stored = localStorage.getItem(KEY);
    const value = stored === null ? NaN : Number(stored);
    return Number.isFinite(value) ? clamp(value) : BACKGROUND_DEFAULT;
  } catch {
    return BACKGROUND_DEFAULT;
  }
}

/** The dashboard photo wash reads this variable; see app/workspace-glass.css. */
function apply(value: number) {
  document.documentElement.style.setProperty("--bw-photo-visibility", String(value));
}

/**
 * How much of the dashboard background photo shows through, 0 to 100.
 * Saved per device, shared by the staff and platform admin dashboards, and
 * kept in step across open tabs and controls.
 */
export function useBackgroundVisibility() {
  const [value, setValue] = useState(BACKGROUND_DEFAULT);
  useEffect(() => {
    const sync = () => { const next = read(); setValue(next); apply(next); };
    sync();
    const onStorage = (event: StorageEvent) => { if (event.key === KEY || event.key === null) sync(); };
    window.addEventListener("storage", onStorage);
    window.addEventListener(EVENT, sync);
    return () => { window.removeEventListener("storage", onStorage); window.removeEventListener(EVENT, sync); };
  }, []);
  const update = useCallback((next: number) => {
    const value = clamp(next);
    try {
      if (value === BACKGROUND_DEFAULT) localStorage.removeItem(KEY);
      else localStorage.setItem(KEY, String(value));
    } catch {
      // Storage can be unavailable; the change still applies to this page.
    }
    setValue(value);
    apply(value);
    window.dispatchEvent(new Event(EVENT));
  }, []);
  return [value, update] as const;
}
