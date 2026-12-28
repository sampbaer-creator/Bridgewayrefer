/** The visitor's NFC card design, kept in this tab only (sessionStorage) so the demo dashboard can show it. */
export const DEMO_CARD_KEY = "bridgeway.demo-card";
export type DemoCard = { name: string; material: string; logo: string | null };
export const DEFAULT_DEMO_CARD: DemoCard = { name: "Juniper Dental Studio", material: "wood", logo: null };
export function readDemoCard(): DemoCard {
  try {
    const stored = JSON.parse(sessionStorage.getItem(DEMO_CARD_KEY) ?? "null") as Partial<DemoCard> | null;
    if (!stored || typeof stored !== "object") return DEFAULT_DEMO_CARD;
    return {
      name: typeof stored.name === "string" && stored.name.trim() ? stored.name.slice(0, 40) : DEFAULT_DEMO_CARD.name,
      material: typeof stored.material === "string" ? stored.material : DEFAULT_DEMO_CARD.material,
      logo: typeof stored.logo === "string" && stored.logo.startsWith("data:image/") ? stored.logo : null,
    };
  } catch { return DEFAULT_DEMO_CARD; }
}
export function writeDemoCard(card: DemoCard) {
  try { sessionStorage.setItem(DEMO_CARD_KEY, JSON.stringify(card)); }
  catch {
    // A logo too large for storage still shows on this page; only the name and material carry over.
    try { sessionStorage.setItem(DEMO_CARD_KEY, JSON.stringify({ ...card, logo: null })); } catch { /* storage unavailable */ }
  }
}
