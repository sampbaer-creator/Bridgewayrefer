import { pageMetadata } from "../../lib/seo";
import BridgeHero from "../../components/BridgeHero";
import ProductJourney from "../../components/ProductJourney";
import ReferralMotion from "../../components/ReferralMotion";
export const metadata = pageMetadata("How NFC Referral Cards and Referral Tracking Work", "See how a partner-specific NFC referral card opens your form, records the source, and sends a request to the team responsible for follow-up.", "/how-it-works");
export default function Page() {
  return (
    <main id="main-content" className="editorial referral-landing">
      <BridgeHero
        title="From tap to follow-up"
        description="Give each partner an NFC referral card or a link to share. Customers open your form in their browser. Your team sees who sent the referral, assigns the next call, and records the outcome."
        photo="bridge-how-it-works"
      />
      <ReferralMotion audience="general" />
      <ProductJourney audience="general" />
    </main>
  );
}
