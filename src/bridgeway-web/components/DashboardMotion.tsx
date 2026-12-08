"use client";

import { AnimatePresence, motion, useMotionValue, useTransform, animate, type MotionValue } from "motion/react";
import { CircleHelp } from "lucide-react";
import { createContext, useContext, useEffect, useId, useMemo, useRef, useState, type CSSProperties, type KeyboardEvent as ReactKeyboardEvent, type ReactNode } from "react";
import type { Report } from "../lib/api";
import { motionPreset, motionTiming } from "../lib/motion";
import { useReducedMotionPreference } from "../lib/reduced-motion";

const countFormat = new Intl.NumberFormat("en-US");
const monthAxisFormat = new Intl.DateTimeFormat("en-US", { month: "short", timeZone: "UTC" });
const monthFormat = new Intl.DateTimeFormat("en-US", { month: "short", year: "numeric", timeZone: "UTC" });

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
      animation = animate(progress, 1, { duration: motionTiming.countUp / 1000, ease: countEase, onComplete: finish });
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


export type CountStatus = "ready" | "loading" | "unavailable";

/**
 * Animates a verified change within one scope (workspace + period). A new
 * scope, first render, hidden tab or reduced motion shows the exact value.
 */
function ScopedNumber({ value, scope, currency }: { value: number; scope: string; currency: boolean }) {
  const reduced = useReducedMotionPreference();
  const counter = useMotionValue(value);
  const displayed = useTransform(counter, number => formatCount(number, currency));
  const last = useRef<{ value: number; scope: string } | null>(null);
  useEffect(() => {
    const previous = last.current;
    last.current = { value, scope };
    if (!previous || previous.scope !== scope || previous.value === value || reduced || currency || document.hidden) {
      counter.set(value);
      return;
    }
    const animation = animate(counter, value, motionPreset.count);
    const finish = () => { if (document.hidden) { animation.stop(); counter.set(value); } };
    document.addEventListener("visibilitychange", finish);
    return () => {
      animation.stop();
      document.removeEventListener("visibilitychange", finish);
    };
  }, [counter, currency, reduced, scope, value]);
  // One text node: it reads the exact value except during the ~240 ms transition.
  return <motion.span className="bw-exact-count">{displayed}</motion.span>;
}

export function DashboardCount({ value, currency = false, scope = "", status }: {
  value?: number | null;
  currency?: boolean;
  /** Changes within the same scope animate; a new scope shows the exact value. */
  scope?: string;
  status?: CountStatus;
}) {
  const reduced = useReducedMotionPreference();
  const sync = useContext(CountSyncContext);
  // Inside a CountSync screen the opening count-up drives the number until it settles.
  const ticking = !!sync && !sync.settled;
  const previous = useRef<{ value: number | null; scope: string }>({ value: null, scope });
  const [updateVersion, setUpdateVersion] = useState(0);
  const resolved: CountStatus = status ?? (value == null ? "unavailable" : "ready");

  useEffect(() => {
    if (value != null && previous.current.value !== null && previous.current.value !== value && previous.current.scope === scope && !ticking) {
      setUpdateVersion(version => version + 1);
    }
    previous.current = { value: value ?? null, scope };
  }, [scope, value, ticking]);

  if (resolved === "loading" || value == null && resolved === "ready") return <span className="bw-count-value bw-count-loading">
    <span className="bw-count-placeholder" aria-hidden="true" /><span className="sr-only">Loading</span>
  </span>;
  if (resolved === "unavailable" || value == null) return <span className="bw-count-value bw-count-unavailable">
    <span aria-hidden="true">—</span><span className="sr-only">Unavailable</span>
  </span>;
  return <span className="bw-count-value">
    {ticking
      ? <><span className="sr-only">{formatCount(value, currency)}</span><TickingCount value={value} currency={currency} progress={sync.progress} /></>
      : <ScopedNumber value={value} scope={scope} currency={currency} />}
    {!reduced && !ticking && updateVersion > 0 && <span key={updateVersion} className="bw-count-update" aria-hidden="true" />}
  </span>;
}

export function DashboardIndicator({ group }: { group: string }) {
  const reduced = useReducedMotionPreference();
  return <motion.span aria-hidden="true" className="bw-dashboard-indicator" layoutId={reduced ? undefined : group}
    initial={false} transition={reduced ? motionPreset.instant : motionPreset.snappy} />;
}

type ChartMetric = "Submissions" | "Referral link opens" | "Completed referrals";
const chartMetrics = ["Submissions", "Referral link opens", "Completed referrals"] as const;
const metricFieldFor = (metric: ChartMetric) => metric === "Referral link opens" ? "opens" : metric === "Completed referrals" ? "outcomes" : "total";

export function ReferralActivityChart({ trend, reportMonth }: { trend: Report["trend"]; reportMonth: string }) {
  const [mode, setMode] = useState<"Bars" | "Dots" | "Line">("Bars");
  const [metric, setMetric] = useState<ChartMetric>("Submissions");
  const reportIndex = Math.max(0, trend.findIndex(row => row.month === reportMonth) >= 0 ? trend.findIndex(row => row.month === reportMonth) : trend.length - 1);
  const [selection, setSelection] = useState({ reportMonth, index: reportIndex });
  const [compact, setCompact] = useState(false);
  const [tooltipOpen, setTooltipOpen] = useState(false);
  const metricTabs = useRef<Array<HTMLButtonElement | null>>([]);
  const chartId = useId();
  const reducedMotion = useReducedMotionPreference();
  useEffect(() => {
    const query = window.matchMedia("(max-width: 600px)");
    const update = () => setCompact(query.matches);
    update();
    query.addEventListener("change", update);
    return () => query.removeEventListener("change", update);
  }, []);

  const entries = trend.map(row => ({
    ...row,
    label: monthFormat.format(new Date(row.month + "-15T12:00:00Z")),
    tick: monthAxisFormat.format(new Date(row.month + "-15T12:00:00Z")),
  }));
  const metricField = metricFieldFor(metric);
  const values = entries.map(row => row[metricField]);
  const index = selection.reportMonth === reportMonth ? Math.min(selection.index, entries.length - 1) : reportIndex;
  const select = (next: number) => setSelection({ reportMonth, index: next });
  const current = entries[index];
  const hasActivity = values.some(value => value > 0);
  const alternative = hasActivity ? undefined : chartMetrics
    .map(option => ({ option, total: entries.reduce((sum, row) => sum + row[metricFieldFor(option)], 0) }))
    .find(candidate => candidate.option !== metric && candidate.total > 0);
  const step = Math.ceil(Math.max(1, ...values) / 4);
  const width = compact ? 350 : 660;
  const left = compact ? 41 : 56;
  const right = width - 22;
  const spacing = (right - left) / Math.max(1, entries.length);
  const x = (i: number) => left + (i + .5) * spacing;
  const y = (count: number) => 193 - count / (step * 4) * 162;
  const line = entries.map((row, i) => `${x(i)},${y(row[metricField])}`).join(" ");
  const stride = compact ? (entries.length > 7 ? 3 : 2) : (entries.length > 7 ? 2 : 1);
  const handleMetricKeyDown = (event: ReactKeyboardEvent<HTMLButtonElement>, currentIndex: number) => {
    const nextIndex = event.key === "ArrowRight" ? (currentIndex + 1) % 3
      : event.key === "ArrowLeft" ? (currentIndex + 2) % 3
        : event.key === "Home" ? 0
          : event.key === "End" ? 2 : -1;
    if (nextIndex < 0) return;
    event.preventDefault();
    const nextMetric = chartMetrics[nextIndex];
    setMetric(nextMetric);
    metricTabs.current[nextIndex]?.focus();
  };

  return <div className="v3-activity-chart">
    <div className="v3-chart-toolbar">
      <div className="v3-chart-metric-tabs" role="tablist" aria-label="Referral activity metric">
        {chartMetrics.map((option, tabIndex) => (
          <button
            key={option}
            ref={element => { metricTabs.current[tabIndex] = element; }}
            id={`${chartId}-tab-${tabIndex}`}
            type="button"
            role="tab"
            aria-selected={metric === option}
            aria-controls={`${chartId}-panel`}
            tabIndex={metric === option ? 0 : -1}
            onClick={() => setMetric(option)}
            onKeyDown={event => handleMetricKeyDown(event, tabIndex)}
          >
            {metric === option && <motion.span
              className="v3-chart-metric-indicator"
              layoutId={reducedMotion ? undefined : `${chartId}-active-tab`}
              transition={reducedMotion ? motionPreset.instant : motionPreset.snappy}
            />}
            <span>{option}</span>
          </button>
        ))}
      </div>
      <span className="v3-chart-help">
        <button
          type="button"
          className="v3-chart-help-trigger"
          aria-label="About referral activity metrics"
          aria-expanded={tooltipOpen}
          aria-describedby={tooltipOpen ? `${chartId}-tooltip` : undefined}
          onFocus={() => setTooltipOpen(true)}
          onBlur={() => setTooltipOpen(false)}
          onClick={() => setTooltipOpen(true)}
          onKeyDown={event => { if (event.key === "Escape") setTooltipOpen(false); }}
        >
          <CircleHelp size={16} aria-hidden="true" />
        </button>
        <AnimatePresence>
          {tooltipOpen && <motion.span
            id={`${chartId}-tooltip`}
            className="v3-chart-help-popover"
            role="tooltip"
            initial={reducedMotion ? false : { opacity: 0, y: 5 }}
            animate={{ opacity: 1, y: 0 }}
            exit={reducedMotion ? undefined : { opacity: 0, y: 4 }}
            transition={reducedMotion ? motionPreset.instant : motionPreset.standard}
          >
            Compare submitted referrals, referral-link opens, and completed referrals for each month.
          </motion.span>}
        </AnimatePresence>
      </span>
    </div>
    <div className="v3-chart-legend"><span className={`v3-chart-series v3-chart-series-${metricField}`}>{metric}</span></div>
    <div id={`${chartId}-panel`} role="tabpanel" aria-labelledby={`${chartId}-tab-${chartMetrics.indexOf(metric)}`} tabIndex={0}>
    <div className="v3-chart-plot-frame">
    <svg className="v3-chart-plot" viewBox={`0 0 ${width} 221`} aria-hidden="true">
      {[0, 1, 2, 3, 4].map(tick => <g key={tick}>
        <line className="v3-chart-guide" x1={left} x2={right} y1={y(tick * step)} y2={y(tick * step)} />
        <text x={left - 8} y={y(tick * step) + 4} textAnchor="end">{countFormat.format(tick * step)}</text>
      </g>)}
      {hasActivity && mode === "Line" && <>
        <polygon className="v3-chart-area" points={`${x(0)},193 ${line} ${x(entries.length - 1)},193`} />
        <polyline className={`v3-chart-line${metricField === "opens" ? " v3-chart-opens" : ""}`} pathLength={1} points={line} />
        {entries.map((row, i) => <circle className={`v3-chart-point${metricField === "opens" ? " v3-chart-opens" : ""}`} key={row.month} cx={x(i)} cy={y(row[metricField])} r="3" />)}
      </>}
      {hasActivity && mode !== "Line" && entries.map((row, i) => {
        const barWidth = Math.max(6, Math.min(48, spacing * .56));
        return <g key={row.month} className={"v3-chart-mark" + (metricField === "opens" ? " v3-chart-opens" : "") + (i === index ? " is-selected" : "")}
          style={{ "--bar-delay": `${i * 40}ms` } as CSSProperties}>
          {mode === "Bars"
            ? <rect x={x(i) - barWidth / 2} y={y(row[metricField])} width={barWidth} height={193 - y(row[metricField])} rx="3" />
            : <circle cx={x(i)} cy={y(row[metricField])} r="3" />}
        </g>;
      })}
      {entries.map((row, i) => <g key={row.month}>
        {i % stride === 0 && <text x={x(i)} y="214" textAnchor="middle">{row.tick}</text>}
        <rect className="v3-chart-hit" x={x(i) - spacing / 2} y="24" width={spacing} height="170" fill="transparent"
          onPointerEnter={event => { if (event.pointerType === "mouse") select(i); }} onPointerDown={() => select(i)} />
      </g>)}
    </svg>
    {!hasActivity && <div className="bw-chart-empty">
      <p>No {metric.toLowerCase()} in the months shown</p>
      {alternative && <button type="button" className="secondary" onClick={() => setMetric(alternative.option)}>
        Show {alternative.option.toLowerCase()} ({countFormat.format(alternative.total)} across all months shown)
      </button>}
    </div>}
    </div>
    {current && <div className="v3-chart-controls">
      <button type="button" disabled={index <= 0} aria-label="Previous chart interval" onClick={() => select(index - 1)}>{"\u2039"}</button>
      <output aria-live="polite"><span>{current.label}</span>{" · "}<span>{countFormat.format(current[metricField])} {metric.toLowerCase()}</span></output>
      <button type="button" disabled={index >= entries.length - 1} aria-label="Next chart interval" onClick={() => select(index + 1)}>{"\u203a"}</button>
    </div>}
    <details className="v3-chart-data">
      <summary>View chart data</summary>
      <div className="bw-chart-controls">
        <div className="bw-chart-modes" role="group" aria-label="Chart style">
          {(["Bars", "Dots", "Line"] as const).map(option =>
            <button key={option} type="button" aria-pressed={option === mode} onClick={() => setMode(option)}>{option}</button>
          )}
        </div>
        <label className="sr-only" htmlFor="activity-chart-month">Activity month</label>
        <select id="activity-chart-month" value={current?.month ?? ""} onChange={event => select(entries.findIndex(row => row.month === event.target.value))}>
          {entries.map(row => <option key={row.month} value={row.month}>{row.label}</option>)}
        </select>
      </div>
      <div className="v3-chart-table"><table>
        <caption className="sr-only">Monthly submissions, referral link opens and completed referrals. Completed referrals count in the month they were recorded.</caption>
        <thead><tr><th scope="col">Period</th><th scope="col">Submissions</th><th scope="col">Referral link opens</th><th scope="col">Completed referrals</th></tr></thead>
        <tbody>{entries.map(row => <tr key={row.month}><th scope="row">{row.label}</th><td>{row.total}</td><td>{row.opens}</td><td>{row.outcomes}</td></tr>)}</tbody>
      </table></div>
    </details>
    </div>
  </div>;
}
