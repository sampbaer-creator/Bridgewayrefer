import { WORKSPACE_KEY } from "./api";
import { inDemo } from "./demo";

export type Account = { email: string; name: string; provider: "Microsoft" | "Google" };

export function initials(account: Pick<Account, "email"> & Partial<Account>) {
  const source = account.name?.trim() || account.email.split("@")[0] || "";
  const parts = source.split(/[\s._-]+/).filter(Boolean);
  const letters = parts.length > 1 ? parts[0][0] + parts[parts.length - 1][0] : source.slice(0, 2);
  return letters.toUpperCase() || "?";
}

export async function signOut(destination: "/sign-in" | "/admin" = "/sign-in") {
  // Leaving the demo must not end a real session in the same browser.
  if (inDemo()) { window.location.assign("/how-it-works/dashboard"); return; }
  try { await fetch("/api/logout", { method: "POST", headers: { "Content-Type": "application/json" }, body: "{}" }); }
  finally {
    localStorage.removeItem(WORKSPACE_KEY);
    window.location.assign(destination);
  }
}
