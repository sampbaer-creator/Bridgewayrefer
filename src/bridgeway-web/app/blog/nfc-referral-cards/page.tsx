import PagePhoto from "../../../components/PagePhoto";
import { pageMetadata, articleJsonLd } from "../../../lib/seo";
import JsonLd from "../../../components/JsonLd";
import EditorialPhoto from "../../../components/EditorialPhoto";

export const metadata = pageMetadata("How to Set Up NFC Referral Cards", "Learn how to set up an NFC referral card, test the card, and check attribution before handing it to a partner.", "/blog/nfc-referral-cards", { type: "article" });

export default function Page() {
  return <main className="bw-page" id="main-content"><PagePhoto photo="bridge-article-forth" /><article className="bw-doc">
    <JsonLd data={articleJsonLd("How to Set Up NFC Referral Cards", "Learn how to set up an NFC referral card, test the card, and check attribution before handing it to a partner.", "/blog/nfc-referral-cards", "2026-11-01")} />
    <h1 className="public-eyebrow">NFC referral card setup</h1>
      <h2 className="public-headline">NFC Referral Cards <em>Explained</em></h2>
    <a href="/blog">← All field notes</a>
    <p>An NFC referral card, a referral card for business with a chip inside, opens your contact form when someone taps it with a compatible phone. Use this checklist to test the card before a referring office or local partner hands it out.</p>
    <EditorialPhoto src="/photos/referral-handoff.jpg" alt="A business referral card being handed to a customer" />
    <h2>Use a partner-specific referral card</h2>
    <p>Assign the card to the referring partner and receiving office. Each form submission can then carry the referral source.</p>
    <h2>Test the tap</h2>
    <p>Tap the card on a compatible phone and check that it opens the right form. Submit a test request and check the dashboard for the correct partner and receiving location.</p>
    <h2>Tell partners when to hand it out</h2>
    <p>Give partners a simple line to use at the handoff. Explain that the receiving team will follow up after the person submits the form.</p>
    <h2>Check the results each month</h2>
    <p>Once cards are in use, review the dashboard each month. Look at how many requests each partner sent and how many your team completed. If a partner has gone quiet, reach out and thank them for past referrals.</p>
    <aside className="card"><h2>Before the first handoff</h2><ul><li>Confirm the referring partner and receiving office.</li><li>Test the NFC tap.</li><li>Preview the form and check the business name.</li><li>Agree who will follow up on incoming requests.</li></ul></aside>
    <p><a href="/how-it-works">See how the referral reaches your team</a>.</p>
  </article></main>;
}
