import { marketingMetadata } from "../../../lib/site";
import ReferralMotion from "../../../components/ReferralMotion";
export const metadata = marketingMetadata("/industries/dental", "Dental Referral Software for Patient Follow-up", "Dental referral software for patient contact intake, referring office attribution and follow-up status in a shared practice inbox.");

export default function Page() {
  return <main className="bw-page" id="main-content"><article className="bw-doc">
    <h1>Dental referral software for patient follow-up</h1>
    <p>Dental referral software can connect patient contact intake with referring office attribution and follow-up. BridgeWay gives your team a record of who sent a request, which practice receives it and its next status.</p>
    <h2>Track patient referrals from referring dentists</h2>
    <p>Assign a card to a referring office and receiving location. Patients tap the NFC card to open your practice’s branded referral form.</p>
    <h2>Work from a single referral inbox</h2>
    <p>Review patient requests for contact, assign follow-up and update status. Keep clinical records in the practice system your team uses for care. Use BridgeWay for the patient’s contact request and your team’s follow-up.</p>
    <h2>Example dental referral</h2>
    <p>A general dentist recommends an endodontic consultation and gives the patient the specialist’s NFC card. The patient taps it to send a callback request. The specialist’s front desk can see which practice referred them, assign the call, and record when they reach the patient.</p>
    <ReferralMotion audience="dental" />
    <p>See <a href="/blog/nfc-referral-cards">how NFC referral cards work</a> or explore the <a href="/industries/healthcare">healthcare referral workflow</a>.</p>
    <h2>Set up your referral workflow</h2>
    <ul>
      <li><a href="/dental-referral-management">Dental referral management</a></li>
      <li><a href="/digital-dental-referral-cards">Digital dental referral cards</a></li>
      <li><a href="/orthodontic-referral-form">Orthodontic referral form</a></li>
      <li><a href="/oral-surgery-referral-form">Oral surgery referral form</a></li>
      <li><a href="/endodontic-referral-form">Endodontic referral form</a></li>
      <li><a href="/pediatric-dental-referral-form">Pediatric dental referral form</a></li>
    </ul>
    <h2>Start with five referring offices</h2>
    <p>Choose the offices you want to pilot with, test each card and review attributed requests together after the first month. Use the <a href="/tools/referral-tracker">referring-office tracker</a> to record follow-up at the office level.</p>
    <p><a href="#walkthrough">Request a walkthrough</a> or <a href="/">see how BridgeWay works</a>.</p>
  </article></main>;
}
