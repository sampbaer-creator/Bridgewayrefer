"use client";
import { useCallback, useEffect, useState } from "react";
import { signOut } from "../lib/account";
import { api, ApiError } from "../lib/api";
import AdminOnboarding from "./AdminOnboarding";
import { ProviderButton } from "./GoogleSignIn";
import SalesDemoPanel from "./SalesDemoPanel";
import type { Person } from "./SalesPeople";

const KEY = "bridgeway.sales";
type Session = { email: string; salesperson?: boolean; admin?: boolean };

/** A platform admin looking at a salesperson's page. View only: a link sent from here would be recorded as the admin's, not theirs. */
function AdminSalesView({ requested }: { requested: string | null }) {
  const [people, setPeople] = useState<Person[] | null>(null), [viewing, setViewing] = useState(""), [error, setError] = useState("");
  useEffect(() => {
    api<{ people: Person[] }>("/api/admin/sales").then(result => {
      const active = result.people.filter(p => p.state === "Active");
      setPeople(active); setViewing((active.find(p => p.id === requested) ?? active[0])?.id ?? "");
    }).catch(e => setError(e instanceof Error ? e.message : "Could not load salespeople."));
  }, [requested]);
  const person = people?.find(p => p.id === viewing);
  return <>
    <section className="sales-viewing" aria-label="Viewing as admin">
      {error ? <p className="error-message" role="alert">{error}</p>
        : !people ? <p role="status">Loading salespeople…</p>
        : !person ? <p>No one has sales access yet. Add a salesperson in Admin, under Setup links.</p>
        : <>
          <label>Sales page for<select value={viewing} onChange={e => setViewing(e.target.value)}>{people.map(p => <option key={p.id} value={p.id}>{p.email}</option>)}</select></label>
          <p>This is what they see. It’s view only. To send a setup link yourself, use Setup links in Admin.</p>
        </>}
    </section>
    <SalesDemoPanel />
    {person && <AdminOnboarding key={person.id} sales viewing={person.id} />}
  </>;
}

export default function SalesConsole() {
  const [view, setView] = useState<"loading" | "signed-out" | "denied" | "ready">("loading");
  const [session, setSession] = useState<Session | null>(null), [message, setMessage] = useState("");

  const open = useCallback(async () => {
    try {
      const token = sessionStorage.getItem(KEY);
      if (token) { await api("/api/sales/accept", { method: "POST", body: JSON.stringify({ token }) }); sessionStorage.removeItem(KEY); }
      setSession(await api<Session>("/api/sales/session")); setView("ready");
    } catch (e) {
      if (e instanceof ApiError && e.status === 401) { setView("signed-out"); return; }
      setMessage(e instanceof Error ? e.message : "Could not check your access."); setView("denied");
    }
  }, []);
  useEffect(() => {
    const token = new URLSearchParams(window.location.hash.slice(1)).get("token");
    if (token) { sessionStorage.setItem(KEY, token); window.history.replaceState(window.history.state, "", window.location.pathname); }
    if (new URLSearchParams(window.location.search).get("error") === "signin") setMessage("Sign-in didn’t finish. Try again.");
    void open();
  }, [open]);

  if (view !== "ready" || !session) return <main id="main-content" className="bw-page bw-sign-in"><section className="bw-access" aria-label="Sales sign in"><div className="bw-access-card">
    <p className="eyebrow">BRIDGEWAY SALES</p><h1>Sales sign in</h1>
    {view === "loading" ? <p role="status">Checking your access…</p> : <>
      {message && <p role="alert" className="bw-form-alert">{message}</p>}
      <p className="muted">Sign in with the email address that received your sales link.</p>
      <div className="bw-auth-providers">{(["microsoft", "google"] as const).map(provider => <ProviderButton key={provider} provider={provider} hrefOverride={`/staff/login?flow=sales&provider=${provider}`} />)}</div>
    </>}
  </div></section></main>;

  const requested = new URLSearchParams(window.location.search).get("view");
  const asAdmin = session.admin && (requested !== null || !session.salesperson);
  return <main id="main-content" className="dashboard admin-console sales-console">
    <header className="sales-header">
      <img src="/brand-logo.png" alt="BridgeWay Refer" width={150} height={52} />
      <nav aria-label="Sales">{session.admin && <a href="/admin">Back to admin</a>}<span className="muted">{session.email}</span><button type="button" className="secondary" onClick={() => void signOut("/sign-in")}>Sign out</button></nav>
    </header>
    {asAdmin ? <AdminSalesView requested={requested} /> : <><SalesDemoPanel /><AdminOnboarding sales /></>}
  </main>;
}
