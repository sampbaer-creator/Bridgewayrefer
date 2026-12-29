"use client";
import { useEffect, useState } from "react";
import { api } from "../lib/api";
import AdminDropdown from "./AdminDropdown";

type Mailbox = { configured: boolean; email: string; setupEmail?: string; walkthroughEmail?: string };
export default function MailboxSettings() {
  const [mailbox, setMailbox] = useState<Mailbox | null>(null);
  const [error, setError] = useState(""), [message, setMessage] = useState(""), [busy, setBusy] = useState(false);
  useEffect(() => {
    api<Mailbox>("/api/admin/email").then(setMailbox)
      .catch(() => setError("Could not check the sender email. Try refreshing this page."));
  }, []);
  async function test() {
    setBusy(true); setMessage(""); setError("");
    try {
      const { recipients } = await api<{ recipients: string[] }>("/api/admin/email/test", { method: "POST", body: "{}" });
      setMessage(`Microsoft accepted the test email. Check that it arrived at ${recipients.join(" and ")}.`);
    }
    catch (e) { setError(e instanceof Error ? e.message : "Could not send the test email."); }
    finally { setBusy(false); }
  }
  if (!mailbox && !error) return null;
  return <AdminDropdown title="Sender email" note={!mailbox ? "Could not check" : mailbox.configured ? mailbox.email : "Not set up"}>
    {mailbox && <>
      <p><strong>{mailbox.email}</strong> - {mailbox.configured ? "Set up in Exchange" : "Not set up"}</p>
      <p className="muted">Setup links, invitations and welcome emails come from {mailbox.setupEmail || mailbox.email}. Walkthrough replies come from {mailbox.walkthroughEmail || mailbox.email}. Referral alerts come from {mailbox.email}.</p>
      {mailbox.configured && <div className="admin-onboarding-actions">
        <button type="button" className="secondary" disabled={busy} onClick={() => void test()}>{busy ? "Sending test..." : "Send test email"}</button>
      </div>}
    </>}
    {error && <p className="error-message">{error}</p>}
    {message && <p aria-live="polite">{message}</p>}
  </AdminDropdown>;
}
