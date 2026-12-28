"use client";
import type { ReactNode } from "react";
import { trackEvent } from "../lib/analytics";
import { DEMO_PATH } from "../lib/demo";

/** A full page load, so the demo always starts fresh. */
export default function DemoLink({ children = "Try demo", className, placement, onClick }: { children?: ReactNode; className?: string; placement: string; onClick?: () => void }) {
  return <a className={className} href={DEMO_PATH} onClick={() => { trackEvent("demo_click", { placement }); onClick?.(); }}>{children}</a>;
}
