import BridgeHero from "../../../components/BridgeHero";
import ProductJourney from "../../../components/ProductJourney";
import ReferralMotion from "../../../components/ReferralMotion";
export const metadata = { title: "A simpler office-to-office handoff", alternates: { canonical: "/industries/healthcare" } };
export default function Page() {
  return (
    <main id="main-content" className="editorial referral-landing">
      <BridgeHero
        title="A simpler office-to-office handoff"
        description="A referring office shares your card. The patient enters their details, and your team sees who sent them and who needs a call."
        photo="bridge-healthcare"
      />
      <ReferralMotion audience="healthcare" />
      <ProductJourney audience="healthcare" />
    </main>
  );
}
