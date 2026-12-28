"use client";
import { useCallback, useEffect, useId, useState } from "react";
import { X } from "lucide-react";
import { captureReturnFocus, returnFocus } from "../lib/navigation";
import { walkthroughVideo } from "../lib/walkthrough-video";
import WalkthroughVideo from "./WalkthroughVideo";

const seenKey = "bridgeway:walkthrough-seen";

/**
 * The walkthrough video in the staff dashboard: a welcome card until this browser has opened or dismissed it,
 * and a dialog the sidebar can reopen at any time.
 */
export function useStaffWalkthrough() {
  const [unseen, setUnseen] = useState(false);
  const [opener, setOpener] = useState<{ element: HTMLElement | null } | null>(null);
  useEffect(() => { try { setUnseen(!localStorage.getItem(seenKey)); } catch { /* Without storage the sidebar link still works. */ } }, []);
  const dismiss = useCallback(() => {
    setUnseen(false);
    try { localStorage.setItem(seenKey, "1"); } catch { /* Storage is optional. */ }
  }, []);
  const open = useCallback(() => { setOpener({ element: captureReturnFocus() }); }, []);

  const card = unseen ? <section className="v3-walkthrough" aria-labelledby="staff-walkthrough-title">
    <img src={walkthroughVideo.poster} alt="" width={1280} height={720} />
    <div className="v3-walkthrough-copy">
      <h2 id="staff-walkthrough-title">New here? Take the 90-second tour</h2>
      <p>See how a referral arrives, how to follow up, and where everything lives.</p>
    </div>
    <div className="v3-walkthrough-actions">
      <button type="button" className="primary" aria-haspopup="dialog" onClick={open}>Watch the video</button>
      <button type="button" className="secondary" onClick={dismiss}>Dismiss</button>
    </div>
  </section> : null;
  const dialog = opener ? <WalkthroughDialog onClose={() => {
    const target = opener.element;
    setOpener(null);
    dismiss();
    // The card's button is gone once the video has been opened, and on phones the menu it came from has closed.
    window.setTimeout(() => { if (target?.isConnected && target.checkVisibility({ visibilityProperty: true })) returnFocus(target); else document.querySelector<HTMLElement>(".v3-section-heading h1")?.focus(); });
  }} /> : null;
  return { open, card, dialog };
}

function WalkthroughDialog({ onClose }: { onClose: () => void }) {
  const id = useId();
  return <dialog className="bw-video-dialog" aria-labelledby={id}
    ref={node => { if (node && !node.open) node.showModal(); }}
    onCancel={event => { event.preventDefault(); onClose(); }}
    onClick={event => { if (event.target === event.currentTarget) onClose(); }}>
    <div className="bw-video-dialog-body">
      <header><h2 id={id}>Dashboard walkthrough</h2>
        <button type="button" className="bw-video-close" aria-label="Close video" autoFocus onClick={onClose}><X size={20} aria-hidden="true" /></button></header>
      <WalkthroughVideo autoPlay />
    </div>
  </dialog>;
}
