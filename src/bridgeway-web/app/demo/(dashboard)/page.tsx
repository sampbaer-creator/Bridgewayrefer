import StaffDashboard from "../../../components/StaffDashboard";
import { LIVE_DEMO_PATH } from "../../../lib/demo";

/** The real staff dashboard on sample data. lib/demo-api.ts answers its requests in the browser. */
export default function DemoPage() {
  return <>
    <aside className="demo-banner" aria-label="About this demo">
      <p><strong>Demo.</strong> Sample data only. Click anything.</p>
      <nav aria-label="Demo"><a href={LIVE_DEMO_PATH}>Tap a card</a><a href="/contact#walkthrough">Get started</a></nav>
    </aside>
    <StaffDashboard demo />
  </>;
}
