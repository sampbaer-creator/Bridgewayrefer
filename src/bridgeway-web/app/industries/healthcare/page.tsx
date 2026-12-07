import { pageMetadata } from "../../../lib/seo";
import BridgeHero from "../../../components/BridgeHero";
import ProductJourney from "../../../components/ProductJourney";
import ReferralMotion from "../../../components/ReferralMotion";
export const metadata = pageMetadata("Healthcare Referral Tracking for Patient Follow-Up", "Give referring offices a direct way to introduce patients. Route contact requests to the right location and assign follow-up in BridgeWay.", "/industries/healthcare");
export default function Page() {
  return (
    <main id="main-content" className="editorial referral-landing">
      <BridgeHero
        title="Patient referral tracking between offices, without fax or phone tag"
        description="Give referring offices a card or link to your patient contact form. Your front desk sees which office sent each request, which location should receive it, and who owns the follow-up."
        photo="bridge-healthcare"
      />
      <ReferralMotion audience="healthcare" />
      <ProductJourney audience="healthcare" />
      <section className="product-journey" aria-labelledby="healthcare-dental-title">
        <h2 id="healthcare-dental-title">For dental and orthodontic practices</h2>
        <p>See how treatment coordinators can track introductions from referring dentists and organize the first patient call.</p>
        <a href="/industries/dental">Explore dental referral management</a>
      </section>
    </main>
  );
}
