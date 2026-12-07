"use client";

import { useEffect, useState, type ReactNode } from "react";
import { api, ApiError, WORKSPACE_KEY } from "../lib/api";
import { SessionLoader } from "./SessionLoader";
import AuthSlab from "./AuthSlab";
import GoogleSignIn, { ProviderButton } from "./GoogleSignIn";

const INVITE_KEY = "bridgeway.staff-invite";

export default function StaffInvitation({ children }: { children: ReactNode }) {
  const [invite, setInvite] = useState<string | null>(null);
  const [state, setState] = useState<"checking" | "signed-in" | "signed-out" | "unavailable">("checking");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    const fragment = window.location.hash.slice(1);
    const params = new URLSearchParams(fragment);
    if (params.has("invite")) {
      sessionStorage.setItem(INVITE_KEY, fragment);
      window.history.replaceState(window.history.state, "", window.location.pathname + window.location.search);
    }
    const pending = sessionStorage.getItem(INVITE_KEY) || "";
    setInvite(pending);

    if (!pending) return;
    const controller = new AbortController();
    api("/api/staff/session", { signal: controller.signal }).then(
      () => setState("signed-in"),
      (e: unknown) => {
        if (!controller.signal.aborted) setState(e instanceof ApiError && e.status === 401 ? "signed-out" : "unavailable");
      },
    );
    return () => controller.abort();
  }, []);

  async function accept() {
    const params = new URLSearchParams(invite || "");
    setBusy(true);
    setError("");
    try {
      const { businessId } = await api<{ businessId: string }>("/api/invitations/accept", {
        method: "POST",
        body: JSON.stringify({ workspace: params.get("workspace"), token: params.get("invite") }),
      });
      localStorage.setItem(WORKSPACE_KEY, businessId);
      sessionStorage.removeItem(INVITE_KEY);
      window.location.replace("/staff");
    } catch (e) {
      if (e instanceof ApiError && e.status === 401) setState("signed-out");
      else setError(e instanceof Error ? e.message : "Could not accept the invitation. Try again.");
    } finally {
      setBusy(false);
    }
  }

  if (invite === null) return <SessionLoader badge="Invitation" title="Opening your invitation…" />;
  if (!invite) return children;

  const progress = busy ? { value: 8, label: "Joining the workspace…" }
    : state === "signed-in" ? { value: 6, label: "Signed in. Accept to join the workspace." }
    : state === "checking" ? { value: 2, label: "Checking your session…" }
    : state === "unavailable" ? { value: 2, label: "Could not check your access." }
    : { value: 2, label: "Invitation found. Sign in to accept it." };
  return <AuthSlab label="Workspace invitation" badge="Invitation" pane={{
    title: "Workspace invitation",
    description: "Sign in with the email address that received this invitation.",
    progress,
    body: <>
      {state === "signed-out" && <div className="bw-auth-providers"><ProviderButton provider="microsoft" /><GoogleSignIn outlined /></div>}
      {state === "signed-in" && <button className="primary" disabled={busy} onClick={() => void accept()}>{busy ? "Accepting…" : "Accept invitation"}</button>}
      {state === "unavailable" && <p role="alert">Could not check your access. Refresh or sign in again.</p>}
      {(state === "unavailable" || error) && <a className="bw-slab-button" href="/sign-in">Use another account</a>}
      {error && <p role="alert">{error}</p>}
      <button className="secondary" disabled={busy} onClick={() => { sessionStorage.removeItem(INVITE_KEY); setInvite(""); }}>Dismiss invitation</button>
    </>,
  }} />;
}
