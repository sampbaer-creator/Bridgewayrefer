import type { Metadata } from "next";
import PrototypeShell from "../../../components/ui-lab/PrototypeShell";
import DashboardPrototype from "../../../components/ui-lab/DashboardPrototype";

export const metadata: Metadata = {
  title: "Staff dashboard prototype | BridgeWay V3.1 Lab",
  robots: { index: false, follow: false },
};

export default async function UiLabDashboardPage({
  searchParams,
}: { searchParams: Promise<{ material?: string }> }) {
  const { material } = await searchParams;
  return (
    <PrototypeShell active="dashboard" glass={material === "glass"}>
      <DashboardPrototype glass={material === "glass"} />
    </PrototypeShell>
  );
}
