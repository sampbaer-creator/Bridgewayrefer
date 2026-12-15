import EditorialPhoto from "../../components/EditorialPhoto";
import PublicClosing from "../../components/PublicClosing";
import { pageMetadata } from "../../lib/seo";

export const metadata = pageMetadata(
  "Our Story and Why We Built BridgeWay Refer",
  "BridgeWay Refer helps dental practices, healthcare offices, and home service teams follow through after a partner makes an introduction.",
  "/our-story",
  { absoluteTitle: true },
);

export default function Page() {
  return <main className="editorial-article" id="main-content">
    <h1 className="public-eyebrow">Why BridgeWay Refer exists</h1>
    <h2 className="public-headline">A better bridge between introduction <em>and follow-up.</em></h2>
    <p>A referral often starts with a conversation. Once the customer walks away, the receiving team still needs a name, a number and someone to make the call.</p>
    <p>We built BridgeWay Refer for that moment. A card gives the person a simple way to ask for a call, and the request goes to the team that can take it from there.</p>
    <EditorialPhoto src="/photos/bridge-our-story.webp" alt="A small arch of stacked river stones over a forest stream" />
    <section className="card">
      <h2>The handoff deserves a next step.</h2>
      <p>Our focus is simple: keep every referral partner visible, give the receiving team a dashboard, and make it clear who owns the next conversation.</p>
    </section>
    <section className="card">
      <h2>People first. Always.</h2>
      <ul>
        <li>Every introduction matters. A referral is someone&apos;s trust handed to you. It deserves a reply.</li>
        <li>Simple beats complicated. One tap, one form, one dashboard. No apps and no training.</li>
        <li>Partners should feel seen. When you know who sends you work, you can thank them.</li>
      </ul>
    </section>
    <section className="card">
      <h2>Who we built it for</h2>
      <p>Dental and specialty practices get patients from referring offices. Home service teams get jobs from realtors, suppliers and other trades. In both cases, a partner makes the introduction, and the receiving team has to act on it.</p>
      <p>Too often that handoff lives on a sticky note, in an inbox or in a spreadsheet. Calls get missed. Partners never hear what happened. BridgeWay Refer gives each partner a card, records who sent each request, and shows the team which referrals still need a call.</p>
    </section>
    {/* TODO(Sam): Add the approved founder note here. */}
    <PublicClosing title="Let's build a better bridge." secondary="Contact us" accentWords={2} />
  </main>;
}
