import PublicClosing from "../../components/PublicClosing";
import PublicFaq from "../../components/PublicFaq";
import { publicFaqs } from "../../lib/public-faqs";
import { pageMetadata, breadcrumbJsonLd } from "../../lib/seo";
import BridgeHero from "../../components/BridgeHero";
import JsonLd from "../../components/JsonLd";

export const metadata = pageMetadata("Referring Office Tracking for Dental & Ortho Practices", "Track which referring offices send patients, spot offices that have gone quiet, and make sure every referred patient gets a call back.", "/referring-office-tracking", { absoluteTitle: true });

export default function Page() {
  return <main className="bw-page" id="main-content">
    <JsonLd data={breadcrumbJsonLd([["Healthcare", "/industries/healthcare"], ["Referring office tracking", "/referring-office-tracking"]])} />
    <BridgeHero
      keyword="Referring office tracking"
      title="Referring office tracking without the guesswork"
      accentWords={2}
      description="Dental referral tracking that shows which offices send you patients each month, which ones have gone quiet, and which referred patients still need a call."
      photo="bridge-dental"
    />
    <article className="bw-doc public-content">
      <div className="public-feature-grid">
        <section className="public-feature">
          <h2>Know your top referring offices</h2>
          <p>Each referring office gets its own orthodontic or dental referral card. When a patient taps it, the referral arrives already tagged to that office. Monthly reports rank offices by referrals sent and completed.</p>
        </section>
        <section className="public-feature">
          <h2>Check in with offices you haven&apos;t heard from lately</h2>
          <p>The dashboard shows when each partner office last sent you a patient, so you&apos;ll know who to thank and who might enjoy a friendly hello.</p>
        </section>
        <section className="public-feature">
          <h2>Make sure every referred patient hears back</h2>
          <p>Every referral has an owner, a status and a next-action date. Overdue referrals are flagged in the dashboard, so your treatment coordinator always knows who to call next.</p>
        </section>
      </div>
      <h2>How it works in three steps</h2>
      <ol>
        <li>Give each partner office its own card</li>
        <li>The patient taps, and their details come straight to you</li>
        <li>Your team welcomes them and tracks the next step</li>
      </ol>
    </article>
    <PublicFaq items={publicFaqs["/referring-office-tracking"]} />
    <PublicClosing title="Your referring offices deserve a thank-you." description="See who sends you patients, and let them know you noticed." />
  </main>;
}
