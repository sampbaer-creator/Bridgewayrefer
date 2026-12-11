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
    <EditorialPhoto src="/photos/bridge-our-story.webp" />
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
    {/* TODO(Sam): Add the approved founder note here. */}
    <PublicClosing title="Let's build a better bridge." secondary="Contact us" accentWords={2} />
  </main>;
}
