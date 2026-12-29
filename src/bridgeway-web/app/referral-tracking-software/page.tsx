import PublicClosing from "../../components/PublicClosing";
import { pageMetadata, breadcrumbJsonLd } from "../../lib/seo";
import BridgeHero from "../../components/BridgeHero";
import JsonLd from "../../components/JsonLd";

export const metadata = pageMetadata("Referral Tracking Software | BridgeWay Refer", "Referral tracking software that shows which referral partner sent each request, who owns it and what happened next.", "/referral-tracking-software", { absoluteTitle: true });

export default function Page() {
  return <main className="bw-page" id="main-content">
    <JsonLd data={breadcrumbJsonLd([["Referral tracking software", "/referral-tracking-software"]])} />
    <BridgeHero
      keyword="REFERRAL TRACKING SOFTWARE FOR PARTNER REFERRALS"
      title="Referral tracking software that shows who sent every referral"
      accentWords={2}
      description="Give each referral partner a business referral card. Every request lands in one dashboard, tagged to the partner who sent it and assigned to the person who calls back."
      photo="bridge-referral-coastal"
    />
    <article className="bw-doc public-content">
      <h2>What BridgeWay Refer referral tracking software does</h2>
      <ul>
        <li>Capture the source automatically. The referral records the partner and location the moment someone taps a card. Nobody has to ask "how did you hear about us?"</li>
        <li>Every referral reaches the right office. Each request appears in the dashboard of the office that received it, so nothing gets lost, and you can assign each one to a team member to follow up.</li>
        <li>Keep sensitive details out of email. Only the office that receives the referral gets an email alert, and it directs you to the dashboard. Names and contact details stay behind staff sign-in.</li>
      </ul>
      <div className="public-feature-grid">
        <section className="public-feature">
          <h2>Referral management software for every location</h2>
          <p>BridgeWay Refer works as referral management software for teams with one office or many. Card taps feed the dashboard, so a manager can compare referral partners across locations without building a report by hand.</p>
        </section>
        <section className="public-feature">
          <h2>Referral tracking vs. a spreadsheet</h2>
          <p>A spreadsheet records what someone remembers to type. BridgeWay Refer records the referral when it happens, with the partner attached, and keeps the follow-up visible to the whole team. <a href="/blog/referral-tracking-spreadsheet">See the full comparison.</a></p>
        </section>
      </div>
      <h2>Who uses BridgeWay Refer</h2>
      <ul>
        <li>Dental, orthodontic and specialty practices tracking referring dentists</li>
        <li>Healthcare offices receiving patient introductions from partner clinics</li>
        <li>Contractors and home-service teams tracking jobs from local partners</li>
      </ul>
      <h2>Pricing</h2>
      <p>Referral Workspace is $50 per month. <a href="/pricing">See all plans.</a></p>
      <p>Trusted by dental practices, specialists and home service teams who would rather know than guess.</p>
    </article>
    <PublicClosing title="Stop guessing where referrals come from." secondary="Request a walkthrough" accentWords={2} />
  </main>;
}
