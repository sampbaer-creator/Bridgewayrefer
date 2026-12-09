/**
 * NFC card materials shown on the public product pages. Only list what the supplier can make:
 * a finish appears as a choice only when `confirmed` is true. Add colors or finishes here once
 * they are confirmed; the card designer picks them up automatically. Showing a material is a
 * preview, not an offer to sell or ship cards (orders still go through BridgeWay).
 */
export type CardFinish = { id: string; label: string; confirmed: boolean };
export type CardMaterial = {
  id: "metal" | "wood";
  label: string;
  summary: string;
  logoTreatment: string;
  details: string[];
  finishes: CardFinish[];
};

export const cardMaterials: CardMaterial[] = [
  {
    id: "metal",
    label: "Metal",
    summary: "Brushed metal with a weight that feels premium in the hand.",
    logoTreatment: "Logo engraved into the face",
    details: ["Brushed metal face", "Your logo and business name engraved", "Tap to open your referral form"],
    finishes: [{ id: "brushed", label: "Brushed", confirmed: true }],
  },
  {
    id: "wood",
    label: "Wood",
    summary: "Natural wood grain, so no two cards look quite the same.",
    logoTreatment: "Logo laser-engraved into the grain",
    details: ["Natural wood grain", "Your logo and business name laser-engraved", "Tap to open your referral form"],
    finishes: [{ id: "natural", label: "Natural", confirmed: true }],
  },
];

export const materialById = (id: string) => cardMaterials.find(item => item.id === id) ?? cardMaterials[0];
