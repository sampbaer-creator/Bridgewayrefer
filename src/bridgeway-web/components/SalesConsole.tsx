"use client";
import { useCallback, useEffect, useState } from "react";
import { api, ApiError } from "../lib/api";
import AuthSlab from "./AuthSlab";
import { ProviderButton } from "./GoogleSignIn";
import type { Person } from "./SalesPeople";
import SalesWorkspace from "./SalesWorkspace";
import { SessionLoader } from "./SessionLoader";

const KEY = "bridgeway.sales";
type Session = { email: string; salesperson?: boolean; admin?: boolean };

/** A platform admin looking at a salesperson's page. View only: a link sent from here would be recorded as the admin's, not theirs. */
function AdminSalesView({ email, requested }: { email: string; requested: string | null }) {
  const [people, setPeople] = useState<Person[] | null>(null), [viewing, setViewing] = useState(""), [error, setError] = useState("");
  useEffect(() => {
    api<{ people: Person[] }>("/api/admin/sales").then(result => {
      const active = result.people.filter(p => p.state === "Active");
      setPeople(active); setViewing((active.find(p => p.id === requested) ?? active[0])?.id ?? "");
    }).catch(e => setError(e instanceof Error ? e.message : "Could not load salespeople."));
  }, [requested]);
  return <SalesWorkspace email={email} admin people={people} peopleError={error} person={people?.find(p => p.id === viewing)} onPerson={setViewing} />;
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

  if (view === "loading") return <SessionLoader badge="Sales" title="Checking your access…" />;
  if (view !== "ready" || !session) return <AuthSlab label="Sales sign in" badge="Sales" pane={{
    title: "Sales sign in",
    description: "Sign in with the email address that received your sales link.",
    body: <>
      {message && <p role="alert" className="bw-form-alert">{message}</p>}
      <div className="bw-auth-providers">{(["microsoft", "google"] as const).map(provider => <ProviderButton key={provider} provider={provider} hrefOverride={`/staff/login?flow=sales&provider=${provider}`} />)}</div>
    </>,
  }} />;

  const requested = new URLSearchParams(window.location.search).get("view");
  return session.admin && (requested !== null || !session.salesperson)
    ? <AdminSalesView email={session.email} requested={requested} />
    : <SalesWorkspace email={session.email} admin={session.admin} />;
}
