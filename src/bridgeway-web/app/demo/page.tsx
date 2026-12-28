import StaffDashboard from "../../components/StaffDashboard";

/** The real staff dashboard on sample data. lib/demo-api.ts answers its requests in the browser. */
export default function DemoPage() {
  return <>
    <aside className="demo-banner" aria-label="About this demo">
      <p><strong>Demo.</strong> Sample data only. Click anything; refresh to start over.</p>
      <nav aria-label="Demo"><a href="/how-it-works/dashboard">Exit demo</a><a href="/contact#walkthrough">Get started</a></nav>
    </aside>
    <StaffDashboard demo />
  </>;
}
