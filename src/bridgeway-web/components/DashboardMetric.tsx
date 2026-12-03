import type { ReactNode } from "react";
import { DashboardCount } from "./DashboardMotion";

type Props = {
  label: string;
  value?: number | null;
  primary?: boolean;
  children?: ReactNode;
};

export function DashboardMetric({ label, value, primary, children }: Props) {
  return (
    <div className={primary ? "phase-metric workbench-headline" : "phase-metric"}>
      <h2>{label}</h2>
      <strong><DashboardCount value={value} /></strong>
      {children && <div className="phase-metric-detail">{children}</div>}
    </div>
  );
}
