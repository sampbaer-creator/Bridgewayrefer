import BridgeHero from "../../../components/BridgeHero";
import ProductJourney from "../../../components/ProductJourney";
import ReferralMotion from "../../../components/ReferralMotion";
export const metadata = { title: "Keep the next job in sight", alternates: { canonical: "/industries/trades" } };
export default function Page() {
  return (
    <main id="main-content" className="editorial referral-landing">
      <BridgeHero
        title="Keep the next job in sight"
        description="A contractor recommends your plumbing team. The homeowner taps your card, leaves their details, and your office assigns the call."
        photo="bridge-trades"
      />
      <ReferralMotion audience="trades" />
      <ProductJourney audience="trades" />
    </main>
  );
}
