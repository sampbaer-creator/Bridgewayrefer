"use client";
import { Check } from "lucide-react";
import { createContext, useCallback, useContext, useEffect, useId, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { useReducedMotionPreference } from "../lib/reduced-motion";

/**
 * Shared sign-in surface: a porcelain slab with a sign-in / create-account
 * switch and a progress dial. The dial counts real steps of the journey
 * (choosing an account, opening sign-in, completing setup), never password
 * strength: BridgeWay signs in with Microsoft or Google only.
 */

export const DIAL_STEPS = 8;

export type AuthProgress = { value: number; label: string };

export type AuthPane = {
  title: ReactNode;
  description?: ReactNode;
  body: ReactNode;
  /** Resting dial position and caption for this pane. */
  progress?: AuthProgress;
};

type Props = {
  /** Accessible name for the slab. */
  label: string;
  /** Short label shown in place of the switch on single-purpose screens. */
  badge?: string;
  /** Single-pane screens. */
  pane?: AuthPane;
  /** Two-pane screens with the sign-in / create-account switch. */
  modes?: { initial: "signIn" | "create"; signIn: AuthPane; create: AuthPane };
  wide?: boolean;
  /** Screens that report a problem (expired session, denied access). */
  alert?: boolean;
};

type ProgressSetter = (progress: AuthProgress | null) => void;
const ProgressContext = createContext<ProgressSetter>(() => undefined);

/** Lets content inside a pane drive the dial (for example, the setup form). */
export function useAuthProgress(progress: AuthProgress | null) {
  const set = useContext(ProgressContext);
  const value = progress?.value, label = progress?.label;
  useEffect(() => {
    set(value === undefined || label === undefined ? null : { value, label });
    return () => set(null);
  }, [set, value, label]);
}

const providerName = (element: Element | null) => {
  const anchor = element?.closest<HTMLElement>("[data-provider]");
  if (!anchor || anchor.getAttribute("aria-hidden") === "true") return null;
  return anchor.dataset.provider === "google" ? "Google" : "Microsoft";
};

export default function AuthSlab({ label, badge, pane, modes, wide, alert }: Props) {
  const [mode, setMode] = useState<"signIn" | "create">(modes?.initial ?? "signIn");
  const [reported, setReported] = useState<AuthProgress | null>(null);
  const [hovered, setHovered] = useState<string | null>(null);
  const [opening, setOpening] = useState<string | null>(null);
  const reducedMotion = useReducedMotionPreference();
  const stage = useRef<HTMLElement>(null);
  const frame = useRef(0);
  const headingId = useId();
  const statusId = useId();

  const active = modes ? modes[mode] : pane!;
  const base = reported ?? active.progress ?? { value: 0, label: "Sign in with the account your team uses for work email." };
  const progress: AuthProgress = opening
    ? { value: DIAL_STEPS, label: `Opening ${opening} sign-in…` }
    : hovered && base.value < DIAL_STEPS / 2
      ? { value: Math.max(base.value + 1, DIAL_STEPS / 2), label: `Ready to continue with ${hovered}.` }
      : base;
  const value = Math.max(0, Math.min(DIAL_STEPS, Math.round(progress.value)));

  // Returning from the provider with Back restores the page from cache; reset the dial.
  useEffect(() => {
    const reset = (event: PageTransitionEvent) => { if (event.persisted) { setOpening(null); setHovered(null); } };
    window.addEventListener("pageshow", reset);
    return () => window.removeEventListener("pageshow", reset);
  }, []);

  // Soft light follows a mouse pointer; touch and reduced motion keep the resting light.
  useEffect(() => {
    const element = stage.current;
    if (!element || reducedMotion) return;
    const move = (event: PointerEvent) => {
      if (event.pointerType !== "mouse") return;
      cancelAnimationFrame(frame.current);
      frame.current = requestAnimationFrame(() => {
        const slab = element.querySelector<HTMLElement>(".bw-slab");
        if (!slab) return;
        const rect = slab.getBoundingClientRect();
        const lx = Math.max(-1, Math.min(1, ((event.clientX - rect.left) / rect.width) * 2 - 1));
        const ly = Math.max(-1, Math.min(1, ((event.clientY - rect.top) / rect.height) * 2 - 1));
        element.style.setProperty("--slab-gx", `${(50 + lx * 34).toFixed(1)}%`);
        element.style.setProperty("--slab-gy", `${(50 + ly * 34).toFixed(1)}%`);
        slab.style.setProperty("--slab-sx", `${(-lx * 14).toFixed(1)}px`);
        slab.style.setProperty("--slab-sy", `${(10 - ly * 6).toFixed(1)}px`);
        slab.style.setProperty("--slab-hx", `${(lx * 11).toFixed(1)}px`);
        slab.style.setProperty("--slab-hy", `${(-10 + ly * 4).toFixed(1)}px`);
      });
    };
    window.addEventListener("pointermove", move, { passive: true });
    return () => { window.removeEventListener("pointermove", move); cancelAnimationFrame(frame.current); };
  }, [reducedMotion]);

  const setProgress = useCallback<ProgressSetter>(next => setReported(next), []);

  function switchMode(next: "signIn" | "create") {
    if (next === mode) return;
    setMode(next);
    setHovered(null);
    setReported(null);
  }

  return <main ref={stage} className="bw-auth-stage" id="main-content">
    <section className={["bw-slab", wide && "bw-slab-wide", alert && "bw-slab-alert"].filter(Boolean).join(" ")}
      aria-label={label} role={alert ? "alert" : undefined}
      onPointerOver={event => setHovered(providerName(event.target as Element))}
      onPointerLeave={() => setHovered(null)}
      onFocus={event => setHovered(providerName(event.target))}
      onBlur={event => { if (!providerName(event.relatedTarget as Element | null)) setHovered(null); }}
      onClick={event => {
        const name = providerName(event.target as Element);
        if (name && !event.defaultPrevented && !event.metaKey && !event.ctrlKey && !event.shiftKey) setOpening(name);
      }}>
      <div className="bw-slab-top">
        <a className="bw-slab-mark" href="/" aria-label="BridgeWayRefer home">
          <img src="/brand-logo.png" alt="" width={1508} height={518} />
        </a>
        {modes ? <div className="bw-groove" role="group" aria-label="Account" data-mode={mode}>
          <span className="bw-groove-thumb" aria-hidden="true" />
          <button type="button" aria-pressed={mode === "signIn"} onClick={() => switchMode("signIn")}>Sign in</button>
          <button type="button" aria-pressed={mode === "create"} onClick={() => switchMode("create")}>Create account</button>
        </div> : badge && <span className="bw-slab-badge">{badge}</span>}
      </div>

      <div className="bw-dial-wrap">
        <div className="bw-dial" role="progressbar" aria-label="Sign-in progress" aria-valuemin={0} aria-valuemax={DIAL_STEPS}
          aria-valuenow={value} aria-valuetext={progress.label} aria-describedby={statusId}>
          <div className="bw-detents" style={{ transform: `rotate(${value * 11}deg)` }}>
            {Array.from({ length: DIAL_STEPS }, (_, i) => <span key={i} className={i < value ? "bw-detent is-on" : "bw-detent"}
              style={{ "--i": i } as CSSProperties} />)}
          </div>
          <div className="bw-dial-cap" aria-hidden="true">{value === DIAL_STEPS && !opening ? <Check size={16} strokeWidth={2.5} /> : <span />}</div>
        </div>
      </div>

      <div className="bw-slab-copy" key={modes ? mode : undefined}>
        <h1 id={headingId}>{active.title}</h1>
        {active.description && <p className="bw-slab-sub">{active.description}</p>}
      </div>
      <ProgressContext.Provider value={setProgress}>
        <div className="bw-slab-body">{active.body}</div>
      </ProgressContext.Provider>
      <p className="bw-slab-status" id={statusId} role="status" aria-live="polite">{progress.label}</p>
    </section>
  </main>;
}
