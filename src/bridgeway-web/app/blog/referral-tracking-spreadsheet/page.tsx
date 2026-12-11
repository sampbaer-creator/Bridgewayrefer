import PagePhoto from "../../../components/PagePhoto";
import { pageMetadata, breadcrumbJsonLd } from "../../../lib/seo";
import JsonLd from "../../../components/JsonLd";

export const metadata = pageMetadata("BridgeWay Refer vs. a Referral Tracking Spreadsheet", "Compare tracking referrals in a spreadsheet with BridgeWay Refer NFC referral cards and a shared follow-up dashboard.", "/blog/referral-tracking-spreadsheet", { absoluteTitle: true, type: "article" });

const rows: [string, string, string][] = [
  ["How the referral source is captured", "Typed in later, if someone remembers", "Recorded automatically when the card is tapped"],
  ["Who owns the follow-up", "Whoever opens the file", "Assigned to a named staff member with a due date"],
  ["Overdue follow-ups", "Found by scrolling", "Flagged in the dashboard"],
  ["Partner reports", "Built by hand each month", "Monthly reports by partner and office"],
  ["Patient or customer details", "Often emailed around", "Stay behind staff sign-in; alerts contain no personal details"],
  ["Cost", "Free", "$50 per month"],
];

export default function Page() {
  return <main className="bw-page" id="main-content"><PagePhoto photo="bridge-article-verrazzano" />
    <JsonLd data={breadcrumbJsonLd([["Blog", "/blog"], ["Referral tracking spreadsheet", "/blog/referral-tracking-spreadsheet"]])} />
    <article className="bw-doc">
      <h1 className="public-eyebrow">Referral tracking spreadsheet</h1>
      <h2 className="public-headline">BridgeWay Refer vs. a referral tracking <em>spreadsheet</em></h2>
      <p>A referral tracking spreadsheet or a shared referral tracking form is a good place to start. Here&apos;s where teams usually outgrow it.</p>
      <div className="bw-table-scroll"><table className="bw-compare-table">
        <thead><tr><th scope="col">What matters</th><th scope="col">Spreadsheet</th><th scope="col">BridgeWay Refer</th></tr></thead>
        <tbody>{rows.map(([label, sheet, bridgeway]) => <tr key={label}><th scope="row">{label}</th><td data-label="Spreadsheet">{sheet}</td><td data-label="BridgeWay Refer">{bridgeway}</td></tr>)}</tbody>
      </table></div>
    </article>
  </main>;
}
