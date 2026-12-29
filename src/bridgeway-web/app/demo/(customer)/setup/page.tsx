import OwnerOnboarding from "../../../../components/OwnerOnboarding";
import { LIVE_DEMO_PATH } from "../../../../lib/demo";

/** The customer setup page on sample data. */
export default function DemoSetupPage() {
  return <>
    <aside className="demo-banner" aria-label="About this demo">
      <p><strong>Demo.</strong> This is what a new customer sees. Nothing is saved or charged.</p>
      <nav aria-label="Demo"><a href={LIVE_DEMO_PATH}>Back to the demo</a></nav>
    </aside>
    <main id="main-content" className="bw-page bw-sign-in"><OwnerOnboarding demo /></main>
  </>;
}
