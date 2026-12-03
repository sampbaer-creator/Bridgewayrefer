"use client";

import { motion, useMotionValue, useMotionValueEvent, useReducedMotion, animate } from "motion/react";
import { useEffect, useState } from "react";
import type { Report } from "../lib/api";

const countFormat = new Intl.NumberFormat("en-US");
const monthAxisFormat = new Intl.DateTimeFormat("en-US", { month: "short", timeZone: "UTC" });
const monthFormat = new Intl.DateTimeFormat("en-US", { month: "short", year: "numeric", timeZone: "UTC" });

export function DashboardCount({ value, currency = false }: { value?: number | null; currency?: boolean }) {
  const reduced = useReducedMotion();
  const counter = useMotionValue(0);
  const [displayed, setDisplayed] = useState(0);
  const format = (number: number) => currency
    ? "$" + countFormat.format(Math.round(number * 100) / 100)
    : countFormat.format(Math.round(number));
  useMotionValueEvent(counter, "change", setDisplayed);

  useEffect(() => {
    if (value == null) return;
    if (reduced || document.hidden) {
      counter.set(value);
      return;
    }
    const animation = animate(counter, value, { duration: 0.72, ease: [0.2, 0.72, 0.25, 1] });
    return () => animation.stop();
  }, [counter, reduced, value]);

  if (value == null) return <>—</>;
  return <><span className="sr-only">{format(value)}</span><span aria-hidden="true" className="bw-rolling-count">{format(reduced ? value : displayed)}</span></>;
}

export function DashboardIndicator({ group }: { group: string }) {
  const reduced = useReducedMotion();
  return <motion.span aria-hidden="true" className="bw-dashboard-indicator" layoutId={reduced ? undefined : group}
    initial={false} transition={reduced ? { duration: 0 } : { type: "spring", stiffness: 430, damping: 34, mass: 0.85 }} />;
}

export function DashboardSkeleton() {
  return <div className="bw-dashboard-skeleton" aria-hidden="true"><span /><span /><span /></div>;
}

export function ReferralActivityChart({ trend, reportMonth }: { trend: Report["trend"]; reportMonth: string }) {
  const [mode, setMode] = useState<"Bars" | "Dots" | "Line">("Line");
  const [selection, setSelection] = useState({ reportMonth, index: 0 });
  const [compact, setCompact] = useState(false);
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
  const index = selection.reportMonth === reportMonth ? Math.min(selection.index, entries.length - 1) : 0;
  const select = (next: number) => setSelection({ reportMonth, index: next });
  const current = entries[index];
  const hasActivity = entries.some(row => row.opens > 0 || row.total > 0);
  const step = Math.ceil(Math.max(1, ...entries.flatMap(row => [row.opens, row.total])) / 4);
  const width = compact ? 350 : 660;
  const left = compact ? 41 : 56;
  const right = width - 22;
  const spacing = (right - left) / Math.max(1, entries.length);
  const x = (i: number) => left + (i + .5) * spacing;
  const y = (count: number) => 193 - count / (step * 4) * 162;
  const line = (series: "opens" | "total") => entries.map((row, i) => `${x(i)},${y(row[series])}`).join(" ");
  const stride = compact ? (entries.length > 7 ? 3 : 2) : (entries.length > 7 ? 2 : 1);

  return <div className="v3-activity-chart">
    <div className="v3-chart-legend"><span>Referral link opens</span><span>Submissions</span></div>
    <svg className="v3-chart-plot" viewBox={`0 0 ${width} 221`} aria-hidden="true">
      {[0, 1, 2, 3, 4].map(tick => <g key={tick}>
        <line className="v3-chart-guide" x1={left} x2={right} y1={y(tick * step)} y2={y(tick * step)} />
        <text x={left - 8} y={y(tick * step) + 4} textAnchor="end">{countFormat.format(tick * step)}</text>
      </g>)}
      {hasActivity && mode === "Line" && <>
        <polygon className="v3-chart-area" points={`${x(0)},193 ${line("opens")} ${x(entries.length - 1)},193`} />
        <polyline className="v3-chart-line v3-chart-opens" pathLength={1} points={line("opens")} />
        <polyline className="v3-chart-line" pathLength={1} points={line("total")} />
        {entries.map((row, i) => <circle className="v3-chart-point" key={row.month} cx={x(i)} cy={y(row.total)} r="3" />)}
      </>}
      {hasActivity && mode !== "Line" && entries.map((row, i) => (["opens", "total"] as const).map((key, series) => {
        const center = x(i) + (series ? 1 : -1) * Math.min(spacing * .18, 9);
        return <g key={row.month + key} className={"v3-chart-mark" + (key === "opens" ? " v3-chart-opens" : "")}>
          {mode === "Bars"
            ? <rect x={center - 3} y={y(row[key])} width="6" height={193 - y(row[key])} rx="2" />
            : <circle cx={center} cy={y(row[key])} r="3" />}
        </g>;
      }))}
      {entries.map((row, i) => <g key={row.month}>
        {i % stride === 0 && <text x={x(i)} y="214" textAnchor="middle">{row.tick}</text>}
        <rect className="v3-chart-hit" x={x(i) - spacing / 2} y="24" width={spacing} height="170" fill="transparent"
          onPointerEnter={event => { if (event.pointerType === "mouse") select(i); }} onPointerDown={() => select(i)} />
      </g>)}
    </svg>
    {!hasActivity && <p className="bw-chart-empty">No referral activity in this period</p>}
    {current && <div className="v3-chart-controls">
      <button type="button" disabled={index <= 0} aria-label="Previous chart interval" onClick={() => select(index - 1)}>{"\u2039"}</button>
      <output aria-live="polite"><span>{current.label}</span>{" · "}<span>{countFormat.format(current.opens)} Referral link opens</span>{" · "}<span>{countFormat.format(current.total)} submissions</span></output>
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
        <caption className="sr-only">Monthly referral link opens and forms received</caption>
        <thead><tr><th scope="col">Period</th><th scope="col">Referral link opens</th><th scope="col">Submissions</th></tr></thead>
        <tbody>{entries.map(row => <tr key={row.month}><th scope="row">{row.label}</th><td>{row.opens}</td><td>{row.total}</td></tr>)}</tbody>
      </table></div>
    </details>
  </div>;
}
