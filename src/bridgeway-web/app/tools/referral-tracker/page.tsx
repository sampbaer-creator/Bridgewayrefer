import { pageMetadata } from "../../../lib/seo";
export const metadata = pageMetadata("Free Referral Tracking Spreadsheet Template", "Use this referral tracker template to record referring offices, assignment dates, follow-up due dates and aggregate outcomes.", "/tools/referral-tracker");

export default function Page() {
  return <main className="bw-page" id="main-content"><article className="bw-doc">
    <h1>Free Referral Tracker Template</h1>
    <p>Download a referral tracking spreadsheet for office-level reporting. Record the office, follow-up owner, due date, and totals for requests and outcomes.</p>
    <h2>Use the tracker for office-level records</h2>
    <p>Copy one row per referring office and reporting period. Keep patient names, contact details and clinical notes out of this shared spreadsheet.</p>
    <h2>Give each office a clear owner</h2>
    <p>Record who is responsible for outreach and when your team will check in. Count submitted requests and scheduled outcomes separately.</p>
    <p><a href="/referring-office-tracker.csv" download>Download the referring-office tracker (CSV)</a></p>
    <p><a href="#walkthrough">Request a walkthrough</a> or <a href="/industries/healthcare">see BridgeWay for healthcare practices</a>.</p>
  </article></main>;
}
