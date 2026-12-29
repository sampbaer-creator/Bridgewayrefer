import AdminOnboarding from "../../../../components/AdminOnboarding";
import SalesDemoPanel from "../../../../components/SalesDemoPanel";

/** The sales page on sample customers. lib/demo-api.ts answers its requests in the browser. */
export default function SalesPracticePage() {
  return <>
    <aside className="demo-banner" aria-label="About this page">
      <p><strong>Practice page.</strong> Sample customers only. Nothing is saved, emailed or charged.</p>
      <nav aria-label="Practice"><a href="/sales">Go to your real sales page</a></nav>
    </aside>
    <main id="main-content" className="dashboard admin-console sales-console">
      <header className="sales-header"><img src="/brand-logo.png" alt="BridgeWay Refer" width={150} height={52} /></header>
      <SalesDemoPanel practice />
      <AdminOnboarding sales practice />
    </main>
  </>;
}
