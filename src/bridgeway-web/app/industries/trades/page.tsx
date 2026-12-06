import BridgeHero from "../../../components/BridgeHero";
import ProductJourney from "../../../components/ProductJourney";
import ReferralMotion from "../../../components/ReferralMotion";
export const metadata = { title: "Contractor Referral Tracking Software for Home Services", description: "Track job referrals from contractors and local partners. Capture homeowner requests, assign follow-up, and record job outcomes in one inbox.", alternates: { canonical: "/industries/trades" } };
export default function Page() {
  return (
    <main id="main-content" className="editorial referral-landing">
      <BridgeHero
        title="Keep the next job in sight"
        description="When a contractor recommends your plumbing, HVAC, or roofing team, the homeowner can tap your card or open your link to request a call. Your office sees who referred the job and can assign the follow-up."
        photo="bridge-trades"
      />
      <ReferralMotion audience="trades" />
      <ProductJourney audience="trades" />
    </main>
  );
}
