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
    transition={{ type: "spring", stiffness: 245, damping: 29 }} />;
}

export function DashboardSkeleton() {
  return <div className="bw-dashboard-skeleton" aria-hidden="true"><span /><span /><span /></div>;
}

export function ReferralActivityChart({ trend, reportMonth }: { trend: Report["trend"]; reportMonth: string }) {
  const [mode, setMode] = useState<"Bars" | "Dots" | "Line">("Dots");
  const [selection, setSelection] = useState({ reportMonth, chartMonth: reportMonth });
  const entries = trend.map(row => ({ ...row, label: monthFormat.format(new Date(row.month + "-15T12:00:00Z")) }));
  const selected = selection.reportMonth === reportMonth ? selection.chartMonth : reportMonth;
  const current = entries.find(row => row.month === selected) ?? entries.at(-1);
  const hasActivity = entries.some(row => row.opens > 0 || row.total > 0);
  const peak = Math.max(1, ...entries.flatMap(row => [row.opens, row.total]));
  const chartWidth = 480;
  const column = chartWidth / Math.max(1, entries.length);
  const baseline = 126;
  const scale = (count: number) => count / peak * 112;
  const series = [{ key: "opens", color: "opens-key" }, { key: "total", color: "forms-key" }] as const;

  return <div className="bw-activity-chart">
    <div className="bw-chart-controls">
      <div className="bw-chart-modes" role="group" aria-label="Chart style">
        {(["Bars", "Dots", "Line"] as const).map(option => <button key={option} type="button" aria-pressed={option === mode}
          onClick={() => setMode(option)}>{option}</button>)}
      </div>
      <label className="sr-only" htmlFor="activity-chart-month">Activity month</label>
      <select id="activity-chart-month" value={current?.month ?? ""} onChange={event => setSelection({ reportMonth, chartMonth: event.target.value })}>
        {entries.map(row => <option key={row.month} value={row.month}>{row.label}</option>)}
      </select>
    </div>
    <div className="bw-chart-plot">
    <svg key={mode} className="bw-chart-visual" viewBox={`0 0 ${chartWidth} 148`} aria-hidden="true">
      {[14, 42, 70, 98, 126].map(y => <line key={y} className="bw-chart-guide" x1="0" x2={chartWidth} y1={y} y2={y} />)}
      {current && hasActivity && <rect className="bw-chart-selection" x={entries.indexOf(current) * column} width={column} height="128" rx="6" />}
      {entries.map((row, index) => (entries.length <= 7 || index % 2 === 0 || index === entries.length - 1) && <text key={row.month}
        x={(index + 0.5) * column} y="143" textAnchor="middle" className="bw-chart-month-label" data-selected={row.month === current?.month}>
        {monthAxisFormat.format(new Date(row.month + "-15T12:00:00Z"))}
      </text>)}
      {hasActivity && series.map(({ key, color }, seriesIndex) => <g className={color} key={key}>
        {mode === "Line" && <polyline className="bw-chart-line" pathLength={1}
          points={entries.map((row, i) => `${(i + 0.5) * column},${baseline - scale(row[key])}`).join(" ")} />}
        {entries.map((row, i) => {
          const center = (i + 0.5) * column;
          const offset = Math.min(column * 0.21, 9);
          const x = center + (seriesIndex ? offset : -offset);
          const height = scale(row[key]);
          const markWidth = Math.min(offset * 1.45, 13);
          if (mode === "Line") return <circle key={row.month} cx={center} cy={baseline - height} r="3" />;
          if (mode === "Dots") return <g key={row.month} className="bw-chart-column" style={{ animationDelay: Math.min(i * 31 + seriesIndex * 42, 210) + "ms" }}>
            {Array.from({ length: height ? Math.ceil(height / 9) : 0 }, (_, dot) =>
              <rect key={dot} x={x - markWidth / 2} y={baseline - 6 - dot * 9} width={markWidth} height="6" rx="1.6" />)}
          </g>;
          return <rect key={row.month} className="bw-chart-column" x={x - offset * 0.65} y={baseline - height}
            width={offset * 1.3} height={height} rx="3" style={{ animationDelay: Math.min(i * 31 + seriesIndex * 42, 210) + "ms" }} />;
        })}
      </g>)}
    </svg>
    {!hasActivity && <p className="bw-chart-empty">No referral activity in this period</p>}
    </div>
    {current && <p className="bw-chart-readout"><strong>{current.label}</strong><span>{countFormat.format(current.opens)} card taps</span><span>{countFormat.format(current.total)} forms received</span></p>}
  </div>;
}
