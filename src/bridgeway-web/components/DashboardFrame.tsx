"use client";

import { forwardRef, useEffect } from "react";
import { trackEvent } from "../lib/analytics";
import type { DemoEvent } from "../lib/sample-dashboard";
import styles from "./ProductPages.module.css";

/** Analytics names for what the framed dashboard reports. Only the kind of control is sent, never what was typed. */
const eventNames: Partial<Record<DemoEvent["event"], string>> = {
  interaction: "dashboard_preview_interaction",
  view: "dashboard_preview_interaction",
  period: "report_period_select",
  chart: "chart_interaction",
};

/**
 * The sample business dashboard (/preview/dashboard) in a browser window. A frame keeps the
 * dashboard's full-screen layout and its phone layout exactly as customers see them.
 */
const DashboardFrame = forwardRef<HTMLIFrameElement, { title?: string; tall?: boolean; onDemoEvent?: (event: DemoEvent["event"]) => void }>(
  function DashboardFrame({ title = "Interactive demo of the BridgeWay business dashboard with sample data", tall = true, onDemoEvent }, ref) {
    useEffect(() => {
      let last = "";
      const onMessage = (message: MessageEvent) => {
        if (message.origin !== window.location.origin) return;
        const data = message.data as Partial<DemoEvent> | null;
        if (!data || data.type !== "bw-demo-event" || !data.event) return;
        onDemoEvent?.(data.event);
        const name = eventNames[data.event];
        // One event per kind in a row: a visitor clicking through the chart is one interaction, not twenty.
        if (name && name + data.event !== last) { last = name + data.event; trackEvent(name, { placement: "product" }); }
      };
      window.addEventListener("message", onMessage);
      return () => window.removeEventListener("message", onMessage);
    }, [onDemoEvent]);

    return <figure className={styles.browser}>
      <div className={styles.browserBar} aria-hidden="true"><span /><span /><span /><b>Interactive demo · sample data</b></div>
      <iframe ref={ref} className={tall ? styles.frame : `${styles.frame} ${styles.frameShort}`} src="/preview/dashboard" title={title} loading="lazy" />
    </figure>;
  });

export default DashboardFrame;
