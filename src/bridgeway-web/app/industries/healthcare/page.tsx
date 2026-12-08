import { pageMetadata } from "../../../lib/seo";
import BridgeHero from "../../../components/BridgeHero";

export const metadata = pageMetadata("Healthcare Referral Management Software for Practices", "Track patient referrals from referring offices. Use digital referral cards, see who sent each patient request, and assign follow-up for dental, orthodontic and specialty practices.", "/industries/healthcare");

export default function Page() {
  return <main className="bw-page" id="main-content">
    <BridgeHero
      title="Healthcare referral software for patient follow-up"
      description="BridgeWay helps dental, orthodontic and specialty practices track patient introductions from referring offices. See which office sent each request, route it to the right location, and give your patient coordinator a clear next step."
      photo="bridge-dental"
    />
    <article className="bw-doc">
    <h2>Digital referral cards for referring offices</h2>
    <p>Give each referring office its own NFC referral card or link. Patients open your branded referral form in their browser, and their request arrives with the referring office and receiving location already attached.</p>
    <h2>Patient referral tracking from request to follow-up</h2>
    <p>Review new requests in a shared inbox, assign the first call, and update the status after each contact. BridgeWay handles contact intake and follow-up. Keep clinical records and care coordination in your practice system.</p>
    <p>For example, when a general dentist refers a patient for an orthodontic consultation, the patient can use that office’s card to request a call. Your treatment coordinator sees the referring dentist in the inbox and can record the next step after reaching the patient.</p>
    <h2>Start with five referring offices</h2>
    <p>Choose five referring offices, test one card or link for each, and agree who will call new patients. At the end of the first month, compare requests by referring office and review which ones reached a scheduled next step.</p>
    <p><a href="/blog/nfc-referral-cards">See how to test a referral card</a> or read <a href="/blog/track-dental-referring-offices">how to track referring dental offices</a>.</p>
  </article></main>;
}
