import ProductJourney from "../../../components/ProductJourney";
import ReferralMotion from "../../../components/ReferralMotion";
import { marketingMetadata } from "../../../lib/site";

export const metadata = marketingMetadata("/industries/healthcare", "Patient Referral Tracking Software", "Capture office-to-office patient introductions with NFC cards and give your front desk one place to assign and track follow-up.");

export default function Page() {
  return <main id="main-content" className="editorial referral-landing">
    <section className="cover home-cover">
      <div className="cover-copy">
        <h1>Patient referral tracking for healthcare teams</h1>
        <p>A referring office hands the patient your NFC card. The patient taps it to share contact details, and your front desk sees who referred them and who needs a call.</p>
        <a className="editorial-button" href="#walkthrough">Request a walkthrough</a>
      </div>
      <ReferralMotion audience="healthcare" hero />
    </section>
    <ProductJourney audience="healthcare" />
    <section className="industry-section">
      <a className="text-link" href="/industries/dental">Explore dental referral tracking →</a>
    </section>
  </main>;
}
