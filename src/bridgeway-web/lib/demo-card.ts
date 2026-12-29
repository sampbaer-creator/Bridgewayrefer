import { inDemo } from "./demo";

/** The visitor's NFC card design, kept in this tab only (sessionStorage) so the demo dashboard can show it. */
export const DEMO_CARD_KEY = "bridgeway.demo-card";
export type DemoCard = { name: string; material: string; logo: string | null };
export const DEFAULT_DEMO_CARD: DemoCard = { name: "Juniper Dental Studio", material: "wood", logo: null };

/**
 * The live sales demo also remembers its card design, sample requests and what was done with them on this device, because
 * tapping a card leaves the dashboard or opens a new tab. Nothing is uploaded. It is cleared by Start over, and ignored
 * and removed 12 hours after it started.
 */
const LIVE_DEMO_KEY = "bridgeway.live-demo";
const LIVE_DEMO_HOURS = 12;
export type DemoSubmission = { id: string; cardId: string; createdAt: string; firstName: string; lastName: string; email: string; phone: string; serviceType: string; notes: string };
type LiveDemo = { startedAt: number; card?: Partial<DemoCard>; submissions: DemoSubmission[]; dashboard?: unknown };

function readLiveDemo(): LiveDemo | null {
  try {
    const stored = JSON.parse(localStorage.getItem(LIVE_DEMO_KEY) ?? "null") as LiveDemo | null;
    if (!stored) return null;
    if (typeof stored.startedAt === "number" && Date.now() - stored.startedAt < LIVE_DEMO_HOURS * 3600000 && Array.isArray(stored.submissions)) return stored;
    localStorage.removeItem(LIVE_DEMO_KEY);
  } catch { /* Storage is optional. */ }
  return null;
}
function writeLiveDemo(change: Partial<LiveDemo>) {
  const next = { startedAt: Date.now(), submissions: [], ...readLiveDemo(), ...change };
  try { localStorage.setItem(LIVE_DEMO_KEY, JSON.stringify(next)); }
  catch {
    // A logo too large for storage: keep the name and the sample requests.
    try { localStorage.setItem(LIVE_DEMO_KEY, JSON.stringify({ ...next, card: next.card && { ...next.card, logo: null } })); } catch { /* storage unavailable */ }
  }
}
export const readDemoSubmissions = () => readLiveDemo()?.submissions ?? [];
export function addDemoSubmission(submission: DemoSubmission) {
  const saved = readDemoSubmissions();
  if (!saved.some(s => s.id === submission.id)) writeLiveDemo({ submissions: [...saved, submission].slice(-20) });
}
export const readDemoDashboard = () => readLiveDemo()?.dashboard;
export const writeDemoDashboard = (dashboard: unknown) => writeLiveDemo({ dashboard });
export function clearLiveDemo({ keepCard = false } = {}) {
  const card = keepCard ? readLiveDemo()?.card : undefined;
  try { localStorage.removeItem(LIVE_DEMO_KEY); if (!keepCard) sessionStorage.removeItem(DEMO_CARD_KEY); } catch { /* Storage is optional. */ }
  if (card) writeLiveDemo({ card });
}
/** A fresh demo for one customer, with their name on the cards, form and dashboard. */
export function startLiveDemo(businessName: string) {
  clearLiveDemo();
  if (businessName.trim()) writeLiveDemo({ card: { ...DEFAULT_DEMO_CARD, name: businessName.trim().slice(0, 40) } });
}

export function readDemoCard(): DemoCard {
  try {
    const stored = (inDemo() && readLiveDemo()?.card) || JSON.parse(sessionStorage.getItem(DEMO_CARD_KEY) ?? "null") as Partial<DemoCard> | null;
    if (!stored || typeof stored !== "object") return DEFAULT_DEMO_CARD;
    return {
      name: typeof stored.name === "string" && stored.name.trim() ? stored.name.slice(0, 40) : DEFAULT_DEMO_CARD.name,
      material: typeof stored.material === "string" ? stored.material : DEFAULT_DEMO_CARD.material,
      logo: typeof stored.logo === "string" && stored.logo.startsWith("data:image/") ? stored.logo : null,
    };
  } catch { return DEFAULT_DEMO_CARD; }
}
export function writeDemoCard(card: DemoCard) {
  if (inDemo()) { writeLiveDemo({ card }); return; }
  try { sessionStorage.setItem(DEMO_CARD_KEY, JSON.stringify(card)); }
  catch {
    // A logo too large for storage still shows on this page; only the name and material carry over.
    try { sessionStorage.setItem(DEMO_CARD_KEY, JSON.stringify({ ...card, logo: null })); } catch { /* storage unavailable */ }
  }
}
