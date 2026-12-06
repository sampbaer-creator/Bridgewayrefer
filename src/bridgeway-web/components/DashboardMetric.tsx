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
  children?: ReactNode;
};

export function DashboardMetric({ label, value, primary, icon: Icon, tone = "blue", scope, status, children }: Props) {
  return (
    <div className={primary ? "phase-metric workbench-headline" : "phase-metric"} data-metric-tone={tone}>
      <h2>{label}</h2>
      {Icon && <span className="bw-metric-icon"><Icon size={16} aria-hidden="true" /></span>}
      <strong><DashboardCount value={value} scope={scope} status={status} /></strong>
      {children && <div className="phase-metric-detail">{children}</div>}
    </div>
  );
}
