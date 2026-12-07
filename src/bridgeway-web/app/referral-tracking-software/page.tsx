import { pageMetadata, breadcrumbJsonLd } from "../../lib/seo";
import BridgeHero from "../../components/BridgeHero";
import JsonLd from "../../components/JsonLd";

export const metadata = pageMetadata("Referral Tracking Software for Partner Referrals", "BridgeWay is referral tracking software that shows which partner sent every referral, who on your team owns it, and what happened next.", "/referral-tracking-software");

export default function Page() {
  return <main className="bw-page" id="main-content">
    <JsonLd data={breadcrumbJsonLd([["Referral tracking software", "/referral-tracking-software"]])} />
    <BridgeHero
      title="Referral tracking software that shows who sent every referral"
      description="Give each referring partner an NFC card or link. Every request lands in one shared inbox, tagged to the partner who sent it and assigned to the person who calls back."
      photo="bridge-how-it-works"
    />
    <article className="bw-doc">
      <h2>What referral tracking software should do</h2>
      <ul>
        <li><strong>Capture the source automatically.</strong> The referral records the partner and location the moment someone taps a card. Nobody has to ask &quot;how did you hear about us?&quot;</li>
        <li><strong>Give every referral an owner.</strong> Assign each request to a staff member with a status and a next-action date, so nothing waits in a shared mailbox.</li>
        <li><strong>Show which partners are sending work.</strong> Monthly reports by referring partner and receiving office show where referrals come from and how many turn into completed visits or jobs.</li>
        <li><strong>Keep sensitive details out of email.</strong> Alerts link to the dashboard. Names and contact details stay behind staff sign-in.</li>
      </ul>
      <h2>Referral tracking vs. a spreadsheet</h2>
      <p>A spreadsheet records what someone remembers to type. BridgeWay records the referral when it happens, with the partner attached, and keeps the follow-up visible to the whole team. <a href="/compare/spreadsheet">See the full comparison</a>.</p>
      <h2>Who uses BridgeWay</h2>
      <ul>
        <li><a href="/industries/healthcare">Dental, orthodontic and specialty practices</a> tracking referring dentists</li>
        <li><a href="/industries/healthcare">Healthcare offices</a> receiving patient introductions from partner clinics</li>
        <li><a href="/industries/trades">Contractors and home-service teams</a> tracking jobs from local partners</li>
      </ul>
      <h2>Pricing</h2>
      <p>Referral Workspace is $50 per location per month. <a href="/pricing">See all plans</a>.</p>
    </article>
  </main>;
}
