import { pageMetadata } from "../../../lib/seo";
import BridgeHero from "../../../components/BridgeHero";

export const metadata = pageMetadata("Contractor Referral Tracking Software for Home Services", "Track job referrals from contractors, realtors and local partners. Use digital referral cards, see who sent each homeowner request, and assign follow-up in one inbox.", "/industries/trades");

export default function Page() {
  return <main className="bw-page" id="main-content">
    <BridgeHero
      title="Contractor referral software for job follow-up"
      description="BridgeWay helps plumbing, HVAC, roofing and other home-service teams track job referrals from contractors, realtors and local partners. See which partner sent each request, route it to the right crew, and give your office a clear next step."
      photo="bridge-trades"
    />
    <article className="bw-doc">
    <h2>Digital referral cards for referring partners</h2>
    <p>Give each referring partner its own NFC referral card or link. Homeowners open your branded request form in their browser, and their request arrives with the referring partner and service area already attached.</p>
    <h2>Job referral tracking from request to follow-up</h2>
    <p>Review new requests in a shared inbox, assign the first call, and update the status after each contact. BridgeWay handles request intake and follow-up. Keep quotes, scheduling and invoicing in your field-service software.</p>
    <p>For example, when a realtor recommends your team to a new homeowner, the homeowner can tap that realtor’s card to request an estimate. Your office sees the realtor in the inbox and can record the next step after reaching the homeowner.</p>
    <h2>Start with five referring partners</h2>
    <p>Choose five partners who already send you work, test one card or link for each, and agree who will call new requests. At the end of the first month, compare requests by partner and review which ones became a quote or a booked job.</p>
    <p><a href="/blog/contractor-referral-program">Read how to run a contractor referral program</a> or <a href="/tools/referral-roi">estimate your referral value</a>.</p>
  </article></main>;
}
