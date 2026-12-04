import BridgeHero from "../../../components/BridgeHero";

export const metadata = { title: "Dental Referral Software for Patient Follow-up", description: "Dental referral software for patient contact intake, referring office attribution and follow-up status in a shared practice inbox.", alternates: { canonical: "/industries/dental" } };

export default function Page() {
  return <main className="bw-page" id="main-content">
    <BridgeHero
      title="Dental referral software for patient follow-up"
      description="Dental referral software can connect patient contact intake with referring office attribution and follow-up. BridgeWay gives your team a record of who sent a request, which practice receives it and its next status."
      photo="bridge-dental"
    />
    <article className="bw-doc">
    <h2>Track patient referrals from referring dentists</h2>
    <p>Assign a card to a referring office and receiving location. Patients can tap the NFC card to open your branded form.</p>
    <h2>Work from a single referral inbox</h2>
    <p>Review patient requests for contact, assign follow-up and update status. Keep clinical records in the practice system your team uses for care. BridgeWay is an intake and follow-up workflow, not clinical referral interoperability or an EHR replacement.</p>
    <h2>Start with five referring offices</h2>
    <p>Choose the offices you want to pilot with, test each route and review attributed requests together after the first month.</p>
    <p><a href="#walkthrough">Request a walkthrough</a> or <a href="/">see how BridgeWay works</a>.</p>
  </article></main>;
}
