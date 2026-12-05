import type { Metadata } from "next";
import PrototypeShell from "../../../components/ui-lab/PrototypeShell";
import DashboardPrototype from "../../../components/ui-lab/DashboardPrototype";

export const metadata: Metadata = {
  title: "Staff dashboard prototype | BridgeWay V3.1 Lab",
  robots: { index: false, follow: false },
};

export default function UiLabDashboardPage() {
  return (
    <PrototypeShell active="dashboard">
      <DashboardPrototype />
    </PrototypeShell>
  );
}
