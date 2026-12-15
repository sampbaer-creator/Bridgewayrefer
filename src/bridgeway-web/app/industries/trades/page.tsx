import PublicClosing from "../../../components/PublicClosing";
import PublicFaq from "../../../components/PublicFaq";
import { publicFaqs } from "../../../lib/public-faqs";
import { pageMetadata } from "../../../lib/seo";
import BridgeHero from "../../../components/BridgeHero";

export const metadata = pageMetadata("Contractor Referral Tracking Software for Home Services", "Track job referrals from contractors, realtors and local partners. See who sent each homeowner request and assign follow-up in one dashboard.", "/industries/trades", { absoluteTitle: true });

export default function Page() {
  return <main className="bw-page" id="main-content">
    <BridgeHero
      keyword="CONTRACTOR REFERRAL TRACKING SOFTWARE"
      title="Contractor referral software for customer follow-up"
      accentWords={2}
      description="BridgeWay Refer is referral software for contractors. Plumbing, HVAC, roofing and other home-service teams use it to track job referrals from contractors, realtors and local partners. See which partner sent each request, route it to the right crew, and give your office a clear next step."
      photo="bridge-trades-dusk"
      rotate={["bridge-trades-1", "bridge-trades-2", "bridge-trades-3", "bridge-trades-4", "bridge-trades-5", "bridge-trades-6"]}
    />
    <article className="bw-doc public-content">
      <div className="public-feature-grid">
        <section className="public-feature">
          <h2>Digital referral cards for referring partners</h2>
          <p>Give each referring partner its own NFC referral card. Homeowners open your branded request form in their browser, and their request comes straight to you with the referring partner already attached.</p>
        </section>
        <section className="public-feature">
          <h2>Job referral tracking from request to follow-up</h2>
          <p>Review new requests in your dashboard, assign the first call, and update the status after each contact. BridgeWay Refer delivers the referral to you. From there, your team quotes, schedules and books the job the way it always does.</p>
        </section>
        <section className="public-feature">
          <h2>Run an HVAC or roofing referral program you can measure</h2>
          <p>A contractor referral program only works if you know who is sending you work. Hand customers and partners business referral cards after a job, and every neighbor they send arrives in your dashboard with the source attached. Getting referrals becomes something you can track, thank and grow.</p>
        </section>
      </div>
      <section className="public-specialties">
        <p className="eyebrow">Made for the trades</p>
        <h2>Every job starts with a recommendation.</h2>
        <div className="public-tile-grid">
          <article><h3>HVAC</h3><p>Give customers a card after every install so their neighbors call you first.</p></article>
          <article><h3>Roofing</h3><p>Turn every finished roof into the next estimate on the block.</p></article>
          <article><h3>Plumbing &amp; electrical</h3><p>Know which realtors and property managers send you the most work.</p></article>
          <article><h3>Remodeling</h3><p>Big jobs come from trust. See exactly who&apos;s sending it your way.</p></article>
        </div>
      </section>
      <h2>Built for the truck. Ready for the office.</h2>
      <ul>
        <li>Hand out a card after a job. No apps and no paperwork.</li>
        <li>Every request lands in your dashboard with the referral partner already attached.</li>
        <li>Assign each new lead to the right team member in a tap.</li>
        <li>See which partners send the most work so you know who to thank.</li>
        <li>One simple monthly price that fits a small shop.</li>
      </ul>
    </article>
    {/* TODO(Sam): Add the approved pilot results and contractor testimonial here. */}
    <PublicFaq items={publicFaqs["/industries/trades"]} />
    <PublicClosing title="Your best customers are already talking." secondary="See how it works" accentWords={2} />
  </main>;
}
