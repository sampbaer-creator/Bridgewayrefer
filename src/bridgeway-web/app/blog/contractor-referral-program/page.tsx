import PagePhoto from "../../../components/PagePhoto";
import { pageMetadata, articleJsonLd } from "../../../lib/seo";
import JsonLd from "../../../components/JsonLd";

const title = "How to Run a Contractor Referral Program You Can Actually Track";
const description = "Set up a referral program with realtors, suppliers and other trades, track which partner sent each job, and follow up before the lead goes cold.";
export const metadata = pageMetadata("How to Run a Trackable Contractor Referral Program", description, "/blog/contractor-referral-program", { type: "article" });

export default function Page() {
  return <main className="bw-page" id="main-content"><PagePhoto photo="bridge-article-lift" /><article className="bw-doc">
    <JsonLd data={articleJsonLd(title, description, "/blog/contractor-referral-program", "2026-12-07")} />
    <h1 className="public-eyebrow">Contractor referral programs</h1>
      <h2 className="public-headline">How to run a contractor referral program you can <em>actually track</em></h2>
    <a href="/blog">← All field notes</a>
    <p>Realtors, property managers, suppliers and other trades send home-service businesses a steady stream of work. The problem is rarely getting referrals. It&apos;s knowing who sent which job, and calling back before a competitor does.</p>
    <h2>Pick five partners to start</h2>
    <p>Start with the partners who already send you work. A focused program with five active partners beats a mailing list of fifty.</p>
    <h2>Make referring effortless with referral cards</h2>
    <p>Give each partner a business referral card their client can tap. The homeowner fills out a short form, and the request reaches you with the partner already attached.</p>
    <h2>Call back the same day</h2>
    <p>Assign every new referral to someone with a due date. Referred homeowners often contact more than one contractor, so speed decides the job.</p>
    <h2>Report back to partners</h2>
    <p>Tell partners when their referral turned into a quote or a job. Partners who see results keep referring.</p>
    <h2>Measure what matters</h2>
    <ul>
      <li>Referrals sent per partner each month</li>
      <li>Time to first contact</li>
      <li>Referrals that became quoted or completed jobs</li>
    </ul>
    <p>Review these numbers once a month. Thank your top partners, and check in with any who have gone quiet.</p>
    <p>See how <a href="/industries/trades">BridgeWay Refer works for contractors</a>.</p>
  </article></main>;
}
