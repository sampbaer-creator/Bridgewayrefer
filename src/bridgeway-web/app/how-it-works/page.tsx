import BridgeHero from "../../components/BridgeHero";
import ProductJourney from "../../components/ProductJourney";
import ReferralMotion from "../../components/ReferralMotion";
export const metadata = { title: "From tap to follow-up", alternates: { canonical: "/how-it-works" } };
export default function Page() {
  return (
    <main id="main-content" className="editorial referral-landing">
      <BridgeHero
        title="From tap to follow-up"
        description="Give each partner their own NFC referral card. A customer opens your form and shares their contact details. Your team sees the referral source, assigns an owner and records the outcome."
        photo="bridge-how-it-works"
      />
      <ReferralMotion audience="general" />
      <ProductJourney audience="general" />
    </main>
  );
}
