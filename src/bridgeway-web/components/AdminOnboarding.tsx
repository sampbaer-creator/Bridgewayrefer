"use client";
import AdminDropdown from "./AdminDropdown";
import MailboxSettings from "./MailboxSettings";
import SalesPeople from "./SalesPeople";
import SetupLinkShare from "./SetupLinkShare";
import { emailLabels, nextSteps, planLabels, SetupLinkForm, SetupNotices, statusLabels, useSetupLinks } from "./SetupLinks";

/** Setup links for a platform admin. Salespeople use SalesWorkspace. */
export default function AdminOnboarding() {
  const { customers, config, error, busy, issued, create, newLink } = useSetupLinks();
  return <section className="card admin-customer-onboarding" id="admin-onboarding" aria-label="Setup links">
    <div className="admin-directory-heading"><div><h2>Setup links</h2><p className="muted">Send a new customer their own link. They sign in, check their details, choose their cards and pay. Then their dashboard opens.</p></div></div>
    <SetupNotices config={config} />
    <MailboxSettings />
    <SalesPeople />
    <AdminDropdown title="New setup link" defaultOpen><SetupLinkForm config={config} busy={busy === "create"} heading={false} onCreate={create} /></AdminDropdown>

    {error && <p className="error-message" role="alert">{error}</p>}
    {issued && <SetupLinkShare key={issued.link} link={issued.link} businessName={issued.businessName} ownerName={issued.ownerName} phone={issued.phone} note={emailLabels[issued.email]} />}

    <div className="admin-table"><table className="office-table"><thead><tr><th>Business</th><th>Customer</th><th>Plan</th><th>Status</th><th>Cards</th><th>Added</th><th>New link</th></tr></thead><tbody>
      {(customers ?? []).map(c => <tr key={c.businessId}>
        <td data-label="Business">{c.name}{c.notes && <small className="muted admin-onboarding-note" title={c.notes}>{c.notes}</small>}</td>
        <td data-label="Owner">{c.salesEmail && <small className="muted">Added by {c.salesEmail}</small>}{c.selfSetup && <small className="muted">Started from the demo email</small>}{c.ownerName && <strong className="admin-onboarding-owner">{c.ownerName}</strong>}<small className="muted">{c.ownerEmail}{c.ownerSignedIn && " · signed in"}</small></td>
        <td data-label="Plan">{planLabels[c.plan] ?? c.plan}{c.discounted && c.priceLabel && <small className="muted admin-onboarding-note" title={c.priceLabel}>{c.priceLabel}</small>}</td>
        <td data-label="Status"><span className="admin-status-pill" data-live={c.status === "Owner account connected"}>{statusLabels[c.status] ?? c.status}</span>{c.testMode && <small className="muted"> Sandbox workspace</small>}{c.lastEmail && <small className="muted">Email: {c.lastEmail}</small>}{nextSteps[c.status] && <small className="muted">{nextSteps[c.status]}</small>}{c.linkExpiresAt && c.canIssueLink && <small className="muted"> {c.status === "Link expired" ? "Expired" : "Link expires"} {new Date(c.linkExpiresAt).toLocaleDateString()}</small>}</td>
        <td data-label="Cards">{c.cardRequest && <>
          <strong>{c.readyToEngrave ? "Ready to make" : "Don’t make yet: not paid"}</strong><br />
          {c.cardRequest.quantity} {c.cardRequest.material}{c.cardRequest.finish ? ` · ${c.cardRequest.finish}` : ""}
          {!!c.cardRequest.partners?.length && <small className="muted">For: {c.cardRequest.partners.join(", ")}</small>}
          {c.cardRequest.logoUrl && <small><a href={c.cardRequest.logoUrl} target="_blank" rel="noreferrer">View logo</a></small>}
        </>}</td>
        <td data-label="Added">{new Date(c.createdAt).toLocaleDateString()}</td>
        <td data-label="New link">{c.plan === "corporate"
          ? <a className="secondary" href={`mailto:${c.ownerEmail}?subject=${encodeURIComponent("BridgeWay setup for " + c.name)}`}>Contact owner</a>
          : c.canIssueLink ? <span className="admin-onboarding-actions">
            <button type="button" className="secondary" disabled={busy === c.businessId} onClick={() => void newLink(c, true)}>Email it</button>
            <button type="button" className="secondary" disabled={busy === c.businessId} onClick={() => void newLink(c, false)}>Copy or text it</button>
          </span> : <span className="muted">—</span>}</td>
      </tr>)}
      {customers && !customers.length && <tr><td colSpan={7}>No customers yet. Send your first setup link above.</td></tr>}
      {!customers && !error && <tr><td colSpan={7}>Loading customers…</td></tr>}
    </tbody></table></div>
    {!!customers?.some(c => c.canIssueLink) && <p className="hint">A new link replaces the old one, so the old link stops working.</p>}
  </section>;
}
