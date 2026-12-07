import { pageMetadata, breadcrumbJsonLd } from "../../lib/seo";
import BridgeHero from "../../components/BridgeHero";
import JsonLd from "../../components/JsonLd";

export const metadata = pageMetadata("Referring Office Tracking for Dental and Orthodontic Practices", "Track which referring offices send patients, spot offices that have gone quiet, and make sure every referred patient gets a call back.", "/referring-office-tracking");

export default function Page() {
  return <main className="bw-page" id="main-content">
    <JsonLd data={breadcrumbJsonLd([["Healthcare", "/industries/healthcare"], ["Referring office tracking", "/referring-office-tracking"]])} />
    <BridgeHero
      title="Referring office tracking without the guesswork"
      description="See which offices send you patients each month, which ones have gone quiet, and which referred patients still need a call."
      photo="bridge-dental"
    />
    <article className="bw-doc">
      <h2>Know your top referring offices</h2>
      <p>Each referring office gets its own NFC card or link. When a patient taps it, the referral arrives already tagged to that office. Monthly reports rank offices by referrals sent and completed.</p>
      <h2>Catch offices that stopped referring</h2>
      <p>The referral network view shows when each office last sent a patient. Reach out to a quiet office before the relationship goes cold.</p>
      <h2>Make sure every referred patient hears back</h2>
      <p>Every referral has an owner, a status and a next-action date. Overdue referrals are flagged in the dashboard, so your treatment coordinator always knows who to call next.</p>
      <h2>Start with five offices</h2>
      <p>Most practices start by giving cards to their five most active referring offices, then expand once the team is comfortable. <a href="/blog/nfc-referral-cards">How to set up NFC referral cards</a>.</p>
      <p><a href="/pricing">See pricing</a> · <a href="/industries/healthcare">Healthcare referral software</a></p>
    </article>
  </main>;
}
