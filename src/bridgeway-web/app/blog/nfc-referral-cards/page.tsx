import EditorialPhoto from "../../../components/EditorialPhoto";

export const metadata = { title: "NFC Referral Cards Explained", description: "NFC referral cards open a branded form on a compatible phone. You can also share the referral link directly.", alternates: { canonical: "/blog/nfc-referral-cards" } };

export default function Page() {
  return <main className="bw-page" id="main-content"><article className="bw-doc">
    <h1>NFC Referral Cards Explained</h1>
    <a href="/blog">← All field notes</a>
    <p>NFC referral cards open a branded form on a compatible phone. You can also share the referral link directly.</p>
    <EditorialPhoto src="/photos/referral-handoff.jpg" />
    <h2>Use a partner-specific link</h2>
    <p>Assign the link to the partner and destination before writing the card. Each form submission can then carry the referral source.</p>
    <h2>Test the tap and referral link</h2>
    <p>Try the card on compatible phones and keep its referral link available to staff.</p>
    <h2>Tell partners when to hand it out</h2>
    <p>Give partners a simple line to use at the handoff. Explain that the receiving team will follow up after the person submits the form.</p>
    <aside className="card"><h2>Before the first handoff</h2><ul><li>Confirm the referring partner and receiving office.</li><li>Test the NFC tap and referral link.</li><li>Preview the form and check the business name.</li><li>Agree who will follow up on incoming requests.</li></ul></aside>
  </article></main>;
}
