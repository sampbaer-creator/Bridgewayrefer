"use client";

import { Nfc } from "lucide-react";
import { useRef, useState, type CSSProperties, type PointerEvent as ReactPointerEvent } from "react";
import { useReducedMotionPreference } from "../lib/reduced-motion";
import type { CardMaterial } from "../lib/card-materials";
import styles from "./NfcCard.module.css";

export const nfcMaterialLabels = { metal: "Metal", wood: "Wood", plastic: "Plastic" } as const;

type Props = {
  material: CardMaterial["id"] | "plastic";
  name: string;
  logo?: string | null;
  /** The referring partner the card is assigned to, printed on the back. */
  partner?: string;
  side?: "front" | "back";
  /** Flip when dragged sideways; tilt toward the pointer. Off for small decorative cards. */
  interactive?: boolean;
  onFlip?: () => void;
  /** Put the logo in the middle of the front instead of the top left. */
  centerLogo?: boolean;
  size?: "large" | "medium" | "small";
  className?: string;
};

const initials = (name: string) => name.split(/\s+/).filter(Boolean).slice(0, 2).map(word => word[0]?.toUpperCase()).join("") || "YB";

/**
 * A physical NFC referral card drawn with CSS and SVG. The materials each have their own
 * surface and their own logo treatment; the customer's business is the main identity and
 * BridgeWay appears only as a small mark on the back.
 */
export default function NfcCard({ material, name, logo, partner = "Canyon Family Dental", side = "front", interactive = false, onFlip, centerLogo = false, size = "large", className = "" }: Props) {
  const reduced = useReducedMotionPreference();
  const [tilt, setTilt] = useState({ x: 0, y: 0 });
  const drag = useRef<{ x: number; id: number } | null>(null);
  const [dragX, setDragX] = useState(0);
  const label = `${nfcMaterialLabels[material]} NFC referral card, ${side} view, for ${name}`;

  const move = (event: ReactPointerEvent<HTMLSpanElement>) => {
    if (!interactive || reduced) return;
    if (drag.current && drag.current.id === event.pointerId) {
      setDragX(Math.max(-70, Math.min(70, (event.clientX - drag.current.x) / 2)));
      return;
    }
    if (event.pointerType !== "mouse") return;
    const box = event.currentTarget.getBoundingClientRect();
    setTilt({ x: ((event.clientY - box.top) / box.height - .5) * -10, y: ((event.clientX - box.left) / box.width - .5) * 14 });
  };
  const release = (event: ReactPointerEvent<HTMLSpanElement>) => {
    if (drag.current?.id !== event.pointerId) return;
    const distance = event.clientX - drag.current.x;
    drag.current = null;
    setDragX(0);
    if (Math.abs(distance) > 60) onFlip?.();
  };

  const style = {
    "--tilt-x": `${tilt.x}deg`,
    "--tilt-y": `${tilt.y + dragX}deg`,
    "--shine": `${50 + (tilt.y + dragX) * 3}%`,
  } as CSSProperties;

  return <span className={`${styles.stage} ${styles[size]} ${className}`} style={style}
    onPointerMove={move}
    onPointerLeave={() => setTilt({ x: 0, y: 0 })}
    onPointerDown={event => {
      if (!interactive || !onFlip || event.pointerType === "mouse") return;
      drag.current = { x: event.clientX, id: event.pointerId };
    }}
    onPointerUp={release}
    onPointerCancel={release}
    data-interactive={interactive || undefined}>
    <span className={styles.card} data-side={side} data-dragging={dragX ? "" : undefined} role="img" aria-label={label}>
      <div className={`${styles.face} ${styles.front} ${styles[material]}`}>
        <span className={styles.surface} aria-hidden="true" />
        <span className={`${styles.logo} ${centerLogo ? styles.centered : ""}`}>
          {logo
            // A data URL from the visitor's own file, shown only in this browser. SVGs in <img> cannot run scripts.
            ? <img src={logo} alt={`${name} logo`} width={904} height={310} />
            : <span className={styles.monogram}>{initials(name)}</span>}
        </span>
        <span className={styles.frontFoot}>
          <span className={styles.name}>{name}</span>
          <Nfc className={styles.nfc} size={size === "small" ? 14 : 22} aria-hidden="true" />
        </span>
      </div>
      <div className={`${styles.face} ${styles.back} ${styles[material]}`}>
        <span className={styles.surface} aria-hidden="true" />
        <span className={styles.tapZone}>
          <span className={styles.tapRing}><Nfc size={size === "small" ? 16 : 26} aria-hidden="true" /></span>
          <span className={styles.tapText}>Tap your phone here</span>
        </span>
        <span className={styles.backFoot}>
          {partner ? <span className={styles.referred}><small>Referred by</small>{partner}</span> : <span />}
          <span className={styles.bridgeway}>BridgeWay</span>
        </span>
      </div>
    </span>
  </span>;
}
