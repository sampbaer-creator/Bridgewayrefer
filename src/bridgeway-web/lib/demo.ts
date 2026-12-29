/** The demo pages run real components on sample data in the visitor's browser. Nothing under /demo reaches the server. */
export const DEMO_PATH = "/demo";
/** For showing a customer: tap a card, send the form, watch it arrive. */
export const LIVE_DEMO_PATH = "/demo/live";
/** Where a sample NFC card should point. */
export const DEMO_CARD_PATH = "/demo/card";
/** A practice copy of the sales page. It shows discounts, so the customer-facing demo pages do not link to it. */
export const SALES_PRACTICE_PATH = "/demo/sales";
export const DEMO_SETUP_PATH = "/demo/setup";
/** Sent on window when a sample referral form is submitted. */
export const DEMO_REQUEST_SENT = "bridgeway:demo-request-sent";
export function inDemo() {
  if (typeof window === "undefined") return false;
  const path = window.location.pathname.replace(/\/+$/, "");
  return path === DEMO_PATH || path.startsWith(DEMO_PATH + "/");
}
