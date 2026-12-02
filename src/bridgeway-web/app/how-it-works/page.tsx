import ProductJourney from "../../components/ProductJourney";
import ReferralMotion from "../../components/ReferralMotion";
import { marketingMetadata } from "../../lib/site";

export const metadata = marketingMetadata("/how-it-works", "How NFC Referral Tracking Works", "Assign an NFC referral card to a partner, test the tap, and see how referrals reach your team for follow-up.");

export default function Page() {
  return <main id="main-content" className="editorial referral-landing">
    <section className="cover home-cover">
      <div className="cover-copy">
        <h1>From tap to follow-up</h1>
        <p>Give each partner an NFC card. When a customer taps it, your branded form opens and your team can see who sent the referral.</p>
        <a className="editorial-button" href="#walkthrough">Request a walkthrough</a>
      </div>
      <ReferralMotion audience="general" hero />
    </section>
    <ProductJourney audience="general" />
    <section className="industry-section">
      <h2>Set up your first partner and measure the results</h2>
      <ul>
        <li><a href="/referral-cards">Referral cards for local partners</a></li>
        <li><a href="/referral-tracking-software">Referral tracking software</a></li>
        <li><a href="/referral-management-software">Referral management software</a></li>
        <li><a href="/referral-software-for-small-business">Referral software for small businesses</a></li>
        <li><a href="/blog/nfc-referral-cards">NFC card setup guide</a></li>
        <li><a href="/tools/referral-rate">Referral rate calculator</a></li>
        <li><a href="/tools/referral-roi">Referral ROI calculator</a></li>
        <li><a href="/tools/referral-tracker">Referring-office tracker</a></li>
      </ul>
    </section>
  </main>;
}
