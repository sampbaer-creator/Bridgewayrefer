import { pageMetadata } from "../../../lib/seo";
import BridgeHero from "../../../components/BridgeHero";
import ProductJourney from "../../../components/ProductJourney";
import ReferralMotion from "../../../components/ReferralMotion";
export const metadata = pageMetadata("Contractor Referral Tracking Software for Home Services", "Track job referrals from contractors and local partners. Capture homeowner requests, assign follow-up, and record job outcomes in one inbox.", "/industries/trades");
export default function Page() {
  return (
    <main id="main-content" className="editorial referral-landing">
      <BridgeHero
        title="Contractor referral tracking: see which partner sent every job"
        description="When a contractor recommends your plumbing, HVAC, or roofing team, the homeowner can tap your card or open your link to request a call. Your office sees who referred the job and can assign the follow-up."
        photo="bridge-trades"
      />
      <ReferralMotion audience="trades" />
      <ProductJourney audience="trades" />
    </main>
  );
}
