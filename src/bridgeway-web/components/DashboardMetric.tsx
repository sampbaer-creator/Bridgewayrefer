import type { ReactNode } from "react";
import type { LucideIcon } from "lucide-react";
import { DashboardCount, type CountStatus } from "./DashboardMotion";

type Props = {
  label: string;
  value?: number | null;
  primary?: boolean;
  icon?: LucideIcon;
  tone?: "sage" | "blue" | "amber" | "lavender";
  /** Values in the same scope animate when they change; a new scope shows the exact value. */
  scope?: string;
  status?: CountStatus;
  /** Month-by-month values, oldest first, drawn as a small trend line under the number. */
  trend?: number[];
  children?: ReactNode;
};

export function DashboardMetric({ label, value, primary, icon: Icon, tone = "blue", scope, status, trend, children }: Props) {
  return (
    <div className={primary ? "phase-metric workbench-headline" : "phase-metric"} data-metric-tone={tone}>
      <h2>{label}</h2>
      {Icon && <span className="bw-metric-icon"><Icon size={16} aria-hidden="true" /></span>}
      <strong><DashboardCount value={value} scope={scope} status={status} /></strong>
      {children && <div className="phase-metric-detail">{children}</div>}
      {status !== "loading" && trend && trend.length > 1 && <Sparkline values={trend} />}
    </div>
  );
}

/** A small trend line. Decorative: the number and the change beside it carry the meaning. */
export function Sparkline({ values }: { values: number[] }) {
  const max = Math.max(...values, 1);
  const points = values.map((value, index) => [index / (values.length - 1) * 240, 38 - value / max * 34] as const);
  const line = points.map(([x, y], index) => `${index ? "L" : "M"}${x.toFixed(2)} ${y.toFixed(2)}`).join(" ");
  return <svg className="bw-sparkline" viewBox="0 0 240 40" preserveAspectRatio="none" aria-hidden="true" focusable="false">
    <path d={`${line} L240 40 L0 40 Z`} />
    <path d={line} pathLength={1} />
  </svg>;
}

/** A change against the previous period, coloured and marked with an arrow. */
export function MetricChange({ change, label }: { change: number; label: string }) {
  const trend = change > 0 ? "up" : change < 0 ? "down" : "flat";
  return <span><span className="bw-delta" data-trend={trend}>
    <span aria-hidden="true">{trend === "up" ? "▲" : trend === "down" ? "▼" : "–"}</span>
    {change > 0 ? "+" : ""}{change.toLocaleString()}
  </span> {label}</span>;
}
