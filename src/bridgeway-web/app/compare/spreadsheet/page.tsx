import { pageMetadata, breadcrumbJsonLd } from "../../../lib/seo";
import JsonLd from "../../../components/JsonLd";
import WalkthroughLink from "../../../components/WalkthroughLink";

export const metadata = pageMetadata("BridgeWay vs. a Referral Tracking Spreadsheet", "Compare tracking referrals in a spreadsheet with BridgeWay NFC referral cards and a shared follow-up inbox.", "/compare/spreadsheet");

const rows: [string, string, string][] = [
  ["How the referral source is captured", "Typed in later, if someone remembers", "Recorded automatically when the card is tapped"],
  ["Who owns the follow-up", "Whoever opens the file", "Assigned to a named staff member with a due date"],
  ["Overdue follow-ups", "Found by scrolling", "Flagged in the dashboard"],
  ["Partner reports", "Built by hand each month", "Monthly reports by partner and office"],
  ["Patient or customer details", "Often emailed around", "Stay behind staff sign-in; alerts contain only a link"],
  ["Cost", "Free", "$50 per location per month"],
];

export default function Page() {
  return <main className="bw-page" id="main-content">
    <JsonLd data={breadcrumbJsonLd([["Compare", "/compare/spreadsheet"]])} />
    <article className="bw-doc">
      <h1>BridgeWay vs. a referral tracking spreadsheet</h1>
      <p>A spreadsheet is a good place to start. Our <a href="/tools/referral-tracker">free referral tracker template</a> is one. Here&apos;s where teams usually outgrow it.</p>
      <div className="bw-table-scroll"><table className="bw-compare-table">
        <thead><tr><th scope="col">What matters</th><th scope="col">Spreadsheet</th><th scope="col">BridgeWay</th></tr></thead>
        <tbody>{rows.map(([label, sheet, bridgeway]) => <tr key={label}><th scope="row">{label}</th><td data-label="Spreadsheet">{sheet}</td><td data-label="BridgeWay">{bridgeway}</td></tr>)}</tbody>
      </table></div>
      <p><a href="/pricing">See pricing</a> or <WalkthroughLink className="bw-text-link" showArrow={false}>request a walkthrough</WalkthroughLink></p>
    </article>
  </main>;
}
