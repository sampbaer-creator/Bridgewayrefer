"use client";
import { useId, useState, type ReactNode } from "react";

/**
 * Shared sign-in surface: a split card with the bridge photo on the left and
 * the form on the right. BridgeWay signs in with Microsoft or Google only, so
 * the form holds provider buttons rather than a password field.
 */

export type AuthPane = {
  title: ReactNode;
  description?: ReactNode;
  body: ReactNode;
};

type Props = {
  /** Accessible name for the card. */
  label: string;
  /** Short label shown in the top corner on single-purpose screens. */
  badge?: string;
  /** Single-pane screens. */
  pane?: AuthPane;
  /** Sign-in and create-account panes that switch in place. */
  modes?: { initial: "signIn" | "create"; signIn: AuthPane; create: AuthPane };
  wide?: boolean;
  /** Screens that report a problem (expired session, denied access). */
  alert?: boolean;
};

/** The photo half of every sign-in card. */
export function AuthPhoto() {
  return <div className="bw-auth-photo" aria-hidden="true">
    <img src="/photos/bridge-our-story.webp" alt="" width={2200} height={1222} decoding="async" />
  </div>;
}

export function AuthMark({ link = true }: { link?: boolean }) {
  const logo = <img src="/brand-logo.png" alt="" width={1508} height={518} />;
  return link
    ? <a className="bw-slab-mark" href="/" aria-label="BridgeWayRefer home">{logo}</a>
    : <span className="bw-slab-mark" aria-hidden="true">{logo}</span>;
}

export default function AuthSlab({ label, badge, pane, modes, wide, alert }: Props) {
  const [mode, setMode] = useState<"signIn" | "create">(modes?.initial ?? "signIn");
  const headingId = useId();
  const active = modes ? modes[mode] : pane!;

  return <main className="bw-auth-stage" id="main-content">
    <section className={["bw-slab", wide && "bw-slab-wide", alert && "bw-slab-alert"].filter(Boolean).join(" ")}
      aria-label={label} role={alert ? "alert" : undefined}>
      <AuthPhoto />
      <div className="bw-auth-panel">
        <div className="bw-slab-top">
          <AuthMark />
          {modes ? <p className="bw-auth-switch">{mode === "signIn"
            ? <>Not a member? <button type="button" onClick={() => setMode("create")}>Create account</button></>
            : <>Already have an account? <button type="button" onClick={() => setMode("signIn")}>Sign in</button></>}</p>
            : badge && <span className="bw-slab-badge">{badge}</span>}
        </div>
        <div className="bw-auth-form">
          <div className="bw-slab-copy" key={modes ? mode : undefined}>
            <h1 id={headingId}>{active.title}</h1>
            {active.description && <p className="bw-slab-sub">{active.description}</p>}
          </div>
          <div className="bw-slab-body">{active.body}</div>
        </div>
      </div>
    </section>
  </main>;
}
