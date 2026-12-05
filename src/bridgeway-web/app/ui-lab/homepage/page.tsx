import type { Metadata } from "next";
import PrototypeShell from "../../../components/ui-lab/PrototypeShell";
import HomepageExperience from "../../../components/HomepageExperience";

export const metadata: Metadata = {
  title: "Public homepage prototype | BridgeWay V3.1 Lab",
  robots: { index: false, follow: false },
};

export default function UiLabHomepagePage() {
  return (
    <PrototypeShell active="homepage">
      <HomepageExperience />
    </PrototypeShell>
  );
}
