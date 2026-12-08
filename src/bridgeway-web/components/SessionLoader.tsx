"use client";
import { useEffect, useState, type ReactNode } from "react";
import { AuthMark, AuthPhoto } from "./AuthSlab";

/**
 * First-open and refresh state for the signed-in areas. It uses the same
 * split card as the sign-in screens, so when the session check finishes the
 * page settles into either the sign-in card or the workspace.
 */

type Props = {
  /** Short label in the top corner, matching the screen this check leads to. */
  badge: string;
  title?: string;
  description?: string;
  /** Problems and recovery actions, such as an error and a Retry button. */
  children?: ReactNode;
};

const SLOW_AFTER_MS = 8000;

export function SessionLoader({ badge, title = "Checking your session…", description = "One moment while we confirm your access.", children }: Props) {
  const [slow, setSlow] = useState(false);
  useEffect(() => {
    const timer = window.setTimeout(() => setSlow(true), SLOW_AFTER_MS);
    return () => window.clearTimeout(timer);
  }, []);
  const failed = Boolean(children);
  const status = failed ? "The check did not finish." : slow ? "Still checking. This is taking longer than usual." : "Verifying your session…";

  return <main className="bw-auth-stage bw-session-stage" id="main-content" aria-busy={!failed}>
    <section className="bw-slab bw-slab-loading" aria-label="Checking your session" data-slow={slow || undefined}>
      <AuthPhoto />
      <div className="bw-auth-panel">
        <div className="bw-slab-top">
          <AuthMark link={false} />
          <span className="bw-slab-badge">{badge}</span>
        </div>
        <div className="bw-auth-form">
          {!failed && <div className="bw-auth-spinner" role="progressbar" aria-label="Session check" aria-valuetext={status} />}
          <div className="bw-slab-copy">
            <h1>{title}</h1>
            <p className="bw-slab-sub">{description}</p>
          </div>
          <div className="bw-slab-body">
            {failed && children}
            {slow && !failed && <>
              <button type="button" className="bw-slab-button bw-session-refresh" onClick={() => window.location.reload()}>Refresh the page</button>
              <a className="bw-slab-note" href="/sign-in">Sign in again instead</a>
            </>}
          </div>
          <p className="bw-slab-status" role="status" aria-live="polite">{status}</p>
        </div>
      </div>
    </section>
  </main>;
}
