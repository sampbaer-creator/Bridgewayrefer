# Product pages (draft for founder review)

Pages under How it works that show what a customer gets. The homepage is unchanged.

| Page | What it shows |
|---|---|
| `/how-it-works` | Same hero and steps as before. The small demo is replaced by the full tour: a card, a phone and the dashboard, connected, following one referral from tap to dashboard. |
| `/how-it-works/dashboard` | A photo of the dashboard and **Try demo** buttons. |
| `/how-it-works/nfc-cards` | Metal and wood cards, and a card designer (name, logo, material, front and back). |
| `/demo` | The real staff dashboard on sample data. No sign-in, not indexed. `/preview/dashboard` redirects here. |

In the header, **How it works** is now a dropdown (Overview, Dashboard, NFC cards), built the same way as About.

## How it stays accurate

- **Same dashboard.** `/demo` renders `components/StaffDashboard.tsx` itself, so dashboard changes appear in the demo without extra work. If the dashboard calls a new endpoint, add it to `lib/demo-api.ts`.
- **Consistent numbers.** Totals are calculated from the individual sample referrals, and dates are relative to today.
- **Photo.** Retake `public/photos/dashboard-*.webp` from `/demo#overview` after a visible redesign, with a new file name.

## Data isolation

- On `/demo`, `api()` answers from `lib/demo-api.ts` in the browser. Nothing calls `/api`, and a refresh starts over.
- The demo uses its own workspace storage key, and signing out of the demo does not end a real session.
- Uploaded logos are read in the browser and kept in `sessionStorage` for that tab. They are never uploaded.
- No page on the site may be framed.

## Analytics

These events go through the existing consent-gated `trackEvent`. They carry only the kind of action, never names, logos or typed text:
`demo_click` (which button), `nfc_material_select` (material only), `logo_preview_complete`.
Walkthrough and signup clicks are already tracked site-wide.

## Card materials (assumptions to confirm)

- Materials are **metal** and **wood** only. Plastic was removed at the founder's request.
- Finishes shown: metal "Brushed", wood "Natural". Add confirmed colors or finishes in `lib/card-materials.ts`. A picker should be added once a material has more than one confirmed finish.
- Logo treatment: engraved on metal, laser-engraved on wood. Confirm with the supplier.
- The back of the card shows "Tap your phone here", the referring partner's name and a small BridgeWay mark. Confirm this layout with the supplier.
- The designer is a preview only. It does not place an order or show a price.

## Removed

- `components/ReferralMotion.tsx`, the small tap, submit and follow-up demo that was on How it works. The tour replaces it, and its test now covers the tour. Its CSS (`.demo-inbox-row` and related rules in `globals.css`) is still there and can be removed later.

## Not yet verified

- Real iPhone Safari. Tested at phone size in Chromium only.
- Performance (Lighthouse) against the current homepage.
