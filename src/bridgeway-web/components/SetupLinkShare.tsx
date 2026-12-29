"use client";
import { useEffect, useRef, useState } from "react";
import { CopyButton } from "./CopyButton";

type Props = { link: string; businessName?: string; ownerName?: string; phone?: string; note?: string };

/** Hand a new setup link to the customer: scan it in person, text it, or copy it. */
export default function SetupLinkShare({ link, businessName, ownerName, phone, note }: Props) {
  const [qr, setQr] = useState(""), [canShare, setCanShare] = useState(false);
  const panel = useRef<HTMLDivElement>(null);
  useEffect(() => { panel.current?.scrollIntoView({ block: "nearest" }); }, [qr]);
  const firstName = ownerName?.trim().split(/\s+/)[0];
  const message = `${firstName ? `Hi ${firstName}, here` : "Here"}'s your link to set up BridgeWay${businessName ? ` for ${businessName}` : ""}. Open it, then sign in with Google or Microsoft: ${link}`;
  useEffect(() => {
    let live = true;
    setCanShare(typeof navigator.share === "function");
    // Drawn in the browser, so the link is not sent to another service.
    import("qrcode").then(({ default: code }) => code.toDataURL(link, { width: 360, margin: 1, errorCorrectionLevel: "M" }))
      .then(data => { if (live) setQr(data); }).catch(() => { if (live) setQr(""); });
    return () => { live = false; };
  }, [link]);

  return <div ref={panel} className="admin-onboarding-issued setup-share" role="status">
    {qr && <figure><img src={qr} alt="QR code for the setup link" width={180} height={180} /><figcaption>Together now? They can scan this.</figcaption></figure>}
    <div>
      <p><strong>The setup link is ready{businessName ? ` for ${businessName}` : ""}.</strong> {note}</p>
      <div className="setup-share-actions">
        <a className="admin-primary-action" href={`sms:${(phone ?? "").replace(/[^\d+]/g, "")}?&body=${encodeURIComponent(message)}`}>Text it</a>
        {canShare && <button type="button" className="secondary" onClick={() => { void navigator.share({ text: message }).catch(() => {}); }}>Share</button>}
        <CopyButton value={message} label="Copy message" copiedName="Message copied" />
        <CopyButton value={link} label="Copy link" name="Copy setup link" copiedName="Setup link copied" />
      </div>
      <input readOnly value={link} aria-label="Setup link" onFocus={e => e.currentTarget.select()} />
      <p className="hint">Send it before you leave this page. For security, we can&apos;t show it again, but you can always make a new one.</p>
    </div>
  </div>;
}
