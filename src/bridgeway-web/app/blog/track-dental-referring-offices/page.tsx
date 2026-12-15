import PagePhoto from "../../../components/PagePhoto";
import { pageMetadata, articleJsonLd } from "../../../lib/seo";
import JsonLd from "../../../components/JsonLd";

const title = "How to Track Referrals From Referring Dental Offices";
const description = "A practical system for tracking which referring dentists send patients, following up fast, and noticing when an office goes quiet.";
export const metadata = pageMetadata("How to Track Referrals From Dental Offices", description, "/blog/track-dental-referring-offices", { type: "article" });

export default function Page() {
  return <main className="bw-page" id="main-content"><PagePhoto photo="bridge-article-night" /><article className="bw-doc">
    <JsonLd data={articleJsonLd(title, description, "/blog/track-dental-referring-offices", "2026-12-07")} />
    <h1 className="public-eyebrow">Dental referral tracking</h1>
      <h2 className="public-headline">How to track referrals from referring <em>dental offices</em></h2>
    <a href="/blog">← All field notes</a>
    <p>For specialists and orthodontists, referring offices are the growth engine. Most practices still track them from memory, on intake forms, or in a spreadsheet updated once a quarter. Here&apos;s a simple system that works.</p>
    <h2>1. Give every referring office its own source</h2>
    <p>&quot;How did you hear about us?&quot; gets unreliable answers. Give each referring office its own dental referral card in place of paper referral pads, so the source is recorded when the patient reaches out rather than typed in later.</p>
    <h2>2. Respond the same day</h2>
    <p>A referred patient is warmest in the first few hours. Route every referral to one dashboard, assign it to a team member, and set a next-action date so the call actually happens.</p>
    <h2>3. Review offices monthly, not yearly</h2>
    <p>Each month, look at referrals sent and completed per office. Flag any office that sent patients last quarter but none in the last 30 to 45 days, and reach out before the relationship cools.</p>
    <h2>4. Close the loop with the referring dentist</h2>
    <p>Referring dentists keep sending patients to practices that tell them what happened. A short monthly note (&quot;we saw four of your patients, thank you&quot;) builds more loyalty than lunch-and-learns alone.</p>
    <h2>Tools that help</h2>
    <ul>
      <li><a href="/blog/nfc-referral-cards">NFC referral cards</a> so each office&apos;s referrals are recorded automatically</li>
      <li><a href="/referring-office-tracking">BridgeWay Refer referring office tracking</a> when a spreadsheet stops keeping up</li>
    </ul>
  </article></main>;
}
