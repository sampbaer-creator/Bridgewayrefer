"use client";
import { useEffect, useState, type CSSProperties, type ReactNode } from "react";
import { DIAL_STEPS } from "./AuthSlab";

/**
 * First-open and refresh state for the signed-in areas. It uses the same
 * porcelain slab as the sign-in screens, so when the session check finishes
 * the page settles into either the sign-in slab or the workspace without a
 * jump in style. The dial's lights chase while the check runs; with reduced
 * motion they rest half lit.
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
      <div className="bw-slab-top">
        <span className="bw-slab-mark" aria-hidden="true">
          <img src="/brand-logo.png" alt="" width={1508} height={518} />
        </span>
        <span className="bw-slab-badge">{badge}</span>
      </div>

      <div className="bw-dial-wrap">
        <div className="bw-dial bw-dial-busy" role="progressbar" aria-label="Session check" aria-valuetext={status}>
          <div className="bw-detents">
            {Array.from({ length: DIAL_STEPS }, (_, i) => <span key={i} className="bw-detent"
              style={{ "--i": i } as CSSProperties} />)}
          </div>
          <div className="bw-dial-cap" aria-hidden="true"><span /></div>
        </div>
      </div>

      <div className="bw-slab-copy">
        <h1>{title}</h1>
        <p className="bw-slab-sub">{description}</p>
      </div>
      <div className="bw-slab-body">
        {failed ? children : <div className="bw-session-ghosts" aria-hidden="true"><span /><span /></div>}
        {slow && !failed && <>
          <button type="button" className="bw-slab-button bw-session-refresh" onClick={() => window.location.reload()}>Refresh the page</button>
          <a className="bw-slab-note" href="/sign-in">Sign in again instead</a>
        </>}
      </div>
      <p className="bw-slab-status" role="status" aria-live="polite">{status}</p>
    </section>
  </main>;
}
