"use client";
import { Check, Copy } from "lucide-react";
import { useEffect, useState } from "react";

type Props = {
  value: string;
  /** Visible label before copying. */
  label?: string;
  /** Accessible name before copying, when it should differ from the label. */
  name?: string;
  /** Accessible name after a successful copy. */
  copiedName?: string;
  className?: string;
  disabled?: boolean;
};

/**
 * One copy control for links and codes. Confirmation appears on the button
 * that was pressed, is announced once after the clipboard write resolves,
 * and a rejected write explains how to copy manually.
 */
export function CopyButton({ value, label = "Copy", name, copiedName, className, disabled }: Props) {
  const [state, setState] = useState<"idle" | "copied" | "failed">("idle");
  useEffect(() => {
    if (state !== "copied") return;
    const timeout = window.setTimeout(() => setState("idle"), 1600);
    return () => window.clearTimeout(timeout);
  }, [state]);
  useEffect(() => { setState("idle"); }, [value]);

  async function copy() {
    try {
      await navigator.clipboard.writeText(value);
      setState("copied");
    } catch {
      setState("failed");
    }
  }

  const copied = state === "copied";
  return <span className="bw-copy">
    <button type="button" className={["secondary", "v3-copy-button", className].filter(Boolean).join(" ")} disabled={disabled}
      aria-label={copied ? copiedName ?? `${name ?? label}: copied` : name} onClick={() => void copy()}>
      {copied ? <Check size={15} aria-hidden="true" /> : <Copy size={15} aria-hidden="true" />}
      <span>{copied ? "Copied" : label}</span>
    </button>
    <span className="sr-only" aria-live="polite">{copied ? "Copied to clipboard." : ""}</span>
    {state === "failed" && <small className="bw-copy-error" role="alert">Copy unavailable. Select the text to copy it manually.</small>}
  </span>;
}
