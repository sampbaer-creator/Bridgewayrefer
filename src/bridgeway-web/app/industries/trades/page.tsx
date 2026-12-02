import ProductJourney from "../../../components/ProductJourney";
import ReferralMotion from "../../../components/ReferralMotion";
import { marketingMetadata } from "../../../lib/site";

export const metadata = marketingMetadata("/industries/trades", "Referral Tracking for Home Service Teams", "Track contractor and trade partner referrals from physical NFC cards through the first callback and follow-up.");

export default function Page() {
  return <main id="main-content" className="editorial referral-landing">
    <section className="cover home-cover">
      <div className="cover-copy">
        <h1>Keep the next job in sight</h1>
        <p>A contractor recommends your plumbing team. The homeowner taps your NFC card, shares their details, and your office assigns the callback.</p>
        <a className="editorial-button" href="#walkthrough">Request a walkthrough</a>
      </div>
      <ReferralMotion audience="trades" hero />
    </section>
    <ProductJourney audience="trades" />
    <section className="industry-section">
      <h2>From a partner introduction to the first callback</h2>
      <p>Say an HVAC technician spots a leaking water heater. They hand the homeowner a card assigned to their business. The homeowner taps it and sends a callback request to the plumber’s office.</p>
      <p>The receiving team can see which partner sent the request, assign a coordinator, and record the next step after calling. The partner stays attached to the referral as the team follows up.</p>
      <a className="text-link" href="/how-it-works">See how to set up partner cards →</a>
    </section>
  </main>;
}
