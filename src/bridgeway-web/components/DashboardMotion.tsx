"use client";

import { motion, useMotionValue, animate, type MotionValue } from "motion/react";
import { createContext, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { motionPreset, motionTiming } from "../lib/motion";
import { useReducedMotionPreference } from "../lib/reduced-motion";

const countFormat = new Intl.NumberFormat("en-US");

function formatCount(value: number, currency = false) {
  return currency
    ? "$" + countFormat.format(Math.round(value * 100) / 100)
    : countFormat.format(Math.round(value));
}

type CountSyncState = { progress: MotionValue<number>; settled: boolean };
const CountSyncContext = createContext<CountSyncState | null>(null);
const countEase = [0.16, 1, 0.3, 1] as const;

/**
 * One clock for every number on a screen. All counts read the same progress value, so they start
 * together once the screen's data has loaded and land on their totals at the same moment.
 * A new playKey (another section or month) plays it again; values that change later update in place.
 */
export function useCountSync(ready: boolean, playKey: string): CountSyncState {
  const reduced = useReducedMotionPreference();
  const progress = useMotionValue(0);
  const [playedKey, setPlayedKey] = useState<string | null>(null);
  const settled = reduced || playedKey === playKey;
  // Rewind as soon as a new screen is shown, so the old totals don't flash before the count starts.
  const shownKey = useRef(playKey);
  if (shownKey.current !== playKey) {
    shownKey.current = playKey;
    if (!settled) progress.jump(0);
  }

  useEffect(() => {
    if (settled) return;
    progress.set(0);
    let animation: ReturnType<typeof animate> | undefined;
    const finish = () => { progress.set(1); setPlayedKey(playKey); };
    const start = () => {
      if (document.hidden) return finish();
      animation = animate(progress, 1, { duration: motionTiming.count / 1000, ease: countEase, onComplete: finish });
    };
    // If part of the data never arrives, play with what is there rather than leave zeros on screen.
    const timer = window.setTimeout(start, ready ? motionTiming.dataDelay : 2500);
    const finishWhenHidden = () => { if (document.hidden) { animation?.stop(); finish(); } };
    document.addEventListener("visibilitychange", finishWhenHidden);
    return () => {
      window.clearTimeout(timer);
      animation?.stop();
      document.removeEventListener("visibilitychange", finishWhenHidden);
    };
  }, [progress, ready, playKey, settled]);

  return useMemo(() => ({ progress, settled }), [progress, settled]);
}

export function CountSync({ value, children }: { value: CountSyncState; children: ReactNode }) {
  return <CountSyncContext.Provider value={value}>{children}</CountSyncContext.Provider>;
}

function TickingCount({ value, currency, progress }: { value: number; currency: boolean; progress: MotionValue<number> }) {
  const ref = useRef<HTMLSpanElement>(null);
  const text = (step: number) => step >= 1 ? formatCount(value, currency) : (currency ? "$" : "") + countFormat.format(Math.round(value * step));
  useEffect(() => {
    if (ref.current) ref.current.textContent = text(progress.get());
    return progress.on("change", step => { if (ref.current) ref.current.textContent = text(step); });
  });
  return <span ref={ref} aria-hidden="true" className="bw-count-ticker">{text(progress.get())}</span>;
}

export function DashboardCount({ value, currency = false }: {
  value?: number | null;
  currency?: boolean;
}) {
  const reduced = useReducedMotionPreference();
  const sync = useContext(CountSyncContext);
  const ticking = !!sync && !sync.settled;
  const previousValue = useRef<number | null>(null);
  const [updateVersion, setUpdateVersion] = useState(0);

  useEffect(() => {
    if (value != null && previousValue.current !== null && previousValue.current !== value && !ticking) {
      setUpdateVersion(version => version + 1);
    }
    previousValue.current = value ?? null;
  }, [value, ticking]);

  if (value == null) return <>?</>;
  return <span className="bw-count-value">
    {ticking
      ? <><span className="sr-only">{formatCount(value, currency)}</span><TickingCount value={value} currency={currency} progress={sync.progress} /></>
      : <span className="bw-exact-count">{formatCount(value, currency)}</span>}
    {!reduced && !ticking && updateVersion > 0 && <span key={updateVersion} className="bw-count-update" aria-hidden="true" />}
  </span>;
}

export function DashboardIndicator({ group }: { group: string }) {
  const reduced = useReducedMotionPreference();
  return <motion.span aria-hidden="true" className="bw-dashboard-indicator" layoutId={reduced ? undefined : group}
    initial={false} transition={reduced ? motionPreset.instant : motionPreset.snappy} />;
}

export function DashboardSkeleton() {
  return <div className="bw-dashboard-skeleton" aria-hidden="true"><span /><span /><span /></div>;
}

export function WorkspaceSessionLoading({ children }: { children?: ReactNode }) {
  return (
    <main className="dashboard" id="main-content" aria-busy="true">
      <section className="card session-check">
        <p className="eyebrow">WORKSPACE ACCESS</p>
        <h1>Checking your workspace…</h1>
        <DashboardSkeleton />
        <p role="status">Your session is being verified before referral data loads.</p>
        {children}
      </section>
    </main>
  );
}
