export const GTM_ID = "GTM-TSJS8XCM";
export const CONSENT_KEY = "bridgeway.analytics-consent";
export type Consent = "granted" | "denied";

/** Public marketing pages that may load Google Tag Manager. Everything else (dashboards, sign-in,
 *  signup, referral intake under /r and /p, admin, legal pages) is never tracked. */
const TRACKED = new Set(["/", "/how-it-works", "/contact", "/blog", "/blog/nfc-referral-cards", "/blog/track-dental-referring-offices", "/blog/contractor-referral-program", "/faq", "/our-story", "/industries/dental", "/industries/trades", "/industries/healthcare", "/pricing", "/referral-tracking-software", "/referring-office-tracking", "/compare/spreadsheet", "/tools/referral-tracker", "/tools/referral-rate", "/tools/referral-roi"]);

export function isTrackedPath(pathname: string | null | undefined) {
  if (!pathname) return false;
  const path = pathname.length > 1 ? pathname.replace(/\/+$/, "") : pathname;
  return TRACKED.has(path);
}

export function readConsent(): Consent | null {
  try {
    const value = localStorage.getItem(CONSENT_KEY);
    return value === "granted" || value === "denied" ? value : null;
  } catch { return null; }
}

/** Global Privacy Control is treated as a refusal, so no banner and no tags. */
export function browserOptedOut() {
  return typeof navigator !== "undefined" && (navigator as Navigator & { globalPrivacyControl?: boolean }).globalPrivacyControl === true;
}

export function trackWalkthrough(event: "walkthrough_click" | "walkthrough_submitted", placement: string) {
  if (!isTrackedPath(location.pathname) || readConsent() !== "granted" || browserOptedOut()) return;
  const browser = window as Window & { dataLayer?: unknown[] };
  browser.dataLayer?.push({ event, page_path: location.pathname, placement });
}

/** Generic consented event for marketing pages (signup start, pricing CTA, tool use, lead). */
export function trackEvent(event: string, params: Record<string, string | number> = {}) {
  if (!isTrackedPath(location.pathname) || readConsent() !== "granted" || browserOptedOut()) return;
  const browser = window as Window & { dataLayer?: unknown[] };
  browser.dataLayer?.push({ event, page_path: location.pathname, ...params });
}
