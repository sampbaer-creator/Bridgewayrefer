import type { ReactNode } from "react";
import type { LucideIcon } from "lucide-react";
import { DashboardCount } from "./DashboardMotion";

type Props = {
  label: string;
  value?: number | null;
  primary?: boolean;
  icon?: LucideIcon;
  tone?: "sage" | "blue" | "amber" | "lavender";
  children?: ReactNode;
};

export function DashboardMetric({ label, value, primary, icon: Icon, tone = "blue", children }: Props) {
  return (
    <div className={primary ? "phase-metric workbench-headline" : "phase-metric"} data-metric-tone={tone}>
      <h2>{label}</h2>
      {Icon && <span className="bw-metric-icon"><Icon size={16} aria-hidden="true" /></span>}
      <strong><DashboardCount value={value} /></strong>
      {children && <div className="phase-metric-detail">{children}</div>}
    </div>
  );
}
