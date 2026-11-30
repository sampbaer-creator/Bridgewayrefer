import { CreditCard, Inbox, Smartphone } from "lucide-react";

export default function ReferralHandoffPreview() {
  return (
    <figure className="handoff-preview">
      <figcaption>Example referral</figcaption>
      <ol role="list">
        <li>
          <strong><CreditCard aria-hidden="true" />Tap or scan</strong>
          <div className="handoff-preview-card">
            <small>Referral card</small>
            <b>Cedar Grove Dental</b>
            <span>Tap to open the form</span>
          </div>
        </li>
        <li>
          <strong><Smartphone aria-hidden="true" />Submit</strong>
          <div className="handoff-preview-phone">
            <small>Cedar Grove Dental</small>
            <b>Request a visit</b>
            <dl><dt>Name</dt><dd>Jamie Lee</dd><dt>Email</dt><dd>jamie@example.com</dd></dl>
          </div>
        </li>
        <li>
          <strong><Inbox aria-hidden="true" />Assign</strong>
          <div className="handoff-preview-inbox">
            <small>Referral inbox</small>
            <b>Jamie Lee</b>
            <dl><dt>From</dt><dd>Maple Dental</dd><dt>Owner</dt><dd>Alex Rivera</dd></dl>
          </div>
        </li>
      </ol>
    </figure>
  );
}
