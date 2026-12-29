import SalesWorkspace from "../../../../components/SalesWorkspace";

/** The sales page on sample customers. lib/demo-api.ts answers its requests in the browser. */
export default function SalesPracticePage() {
  return <>
    <aside className="demo-banner" aria-label="About this page">
      <p><strong>Practice page.</strong> Sample customers only. Nothing is saved, emailed or charged.</p>
      <nav aria-label="Practice"><a href="/sales">Go to your real sales page</a></nav>
    </aside>
    <SalesWorkspace practice email="dana@example.invalid" />
  </>;
}
