# Product pages (draft for founder review)

Pages under How it works that show what a customer gets. The homepage is unchanged.

| Page | What it shows |
|---|---|
| `/how-it-works` | Hero, links to the dashboard and card pages, and four steps from card design to follow-up. |
| `/how-it-works/dashboard` | A photo of the dashboard and **Request a walkthrough** buttons. |
| `/how-it-works/nfc-cards` | Metal and wood cards, and a card designer (name, logo, material, front and back). |
| `/demo` | The real staff dashboard on sample data, with a guided tour, a **New referral** button and **Start over**. No sign-in, not indexed. Started from `/sales`, with the customer's business name on it. `/preview/dashboard` redirects here. |
| `/demo/live` | The live sales demo: tap a card, send the form, see it in the dashboard. Also a card designer and a link to the setup demo. Linked from `/sales`. |
| `/demo/card` | The real referral form, opened by a sample card. This is the address to save on a physical sample NFC card. |
| `/demo/setup` | The customer setup page. Sign-in and payment are skipped. |
| `/demo/sales` | A practice copy of `/sales` with sample customers. It shows the price and discount fields, so the customer-facing demo pages do not link to it. |

In the header, **How it works** is now a dropdown (Overview, Dashboard, NFC cards), built the same way as About.

## How it stays accurate

- **Same dashboard.** `/demo` renders `components/StaffDashboard.tsx` itself, so dashboard changes appear in the demo without extra work. If the dashboard calls a new endpoint, add it to `lib/demo-api.ts`.
- **Guided tour.** Steps are in `lib/demo-tour.ts`. Each one names a dashboard section and the part to outline, so check them after changing the dashboard's layout.
- **Consistent numbers.** Totals are calculated from the individual sample referrals, and dates are relative to today.
- **Photo.** Retake `public/photos/dashboard-*.webp` from `/demo#overview` after a visible redesign, with a new file name.

## Data isolation

- On every `/demo` page, `api()` answers from `lib/demo-api.ts` in the browser. Nothing calls `/api`.
- The live demo keeps the card design, the referrals and any changes to them in `localStorage`, because tapping a card leaves the dashboard. They stay on that device, are cleared by **Start over**, and are ignored and removed 12 hours after the demo started. Other changes (settings, team) start over on a refresh. A request sent on one phone does not appear on another device.
- A practice setup link carries the typed business, name and price after the `#`, which browsers do not send to the server. `/demo` pages are never tracked.
- The demo uses its own workspace storage key, and signing out of the demo does not end a real session.
- Uploaded logos are read in the browser and never uploaded. The public card designer keeps them in `sessionStorage` for that tab.
- No page on the site may be framed.

## Analytics

These events go through the existing consent-gated `trackEvent`. They carry only the kind of action, never names, logos or typed text:
`nfc_material_select` (material only), `logo_preview_complete`.
Walkthrough and signup clicks are already tracked site-wide.

## Card materials (assumptions to confirm)

- Materials are **metal** and **wood** only. Plastic was removed at the founder's request.
- Finishes shown: metal "Brushed", wood "Natural". Add confirmed colors or finishes in `lib/card-materials.ts`. A picker should be added once a material has more than one confirmed finish.
- Logo treatment: engraved on metal, laser-engraved on wood. Confirm with the supplier.
- The back of the card shows "Tap your phone here", the referring partner's name and a small BridgeWay mark. Confirm this layout with the supplier.
- The designer is a preview only. It does not place an order or show a price.

## Walkthrough video
The 90-second video is on `/how-it-works#watch`, in the staff dashboard (a welcome card until the browser has opened or dismissed it, then **Watch walkthrough** in the sidebar), and linked from the automatic walkthrough reply. Mail apps do not play video, so the reply shows a picture that opens the page.

Files and transcript: `lib/walkthrough-video.ts`. Email link and picture: `src/BridgeWay.Api/WalkthroughEmails.cs`. Files are cached for a month, so give a replacement new names. The original ended with "Try the demo"; that ending was replaced because the public pages do not link to the demo. People get the demo link in the reply.

## Removed

- `components/ReferralMotion.tsx`, the small tap, submit and follow-up demo that was on How it works. The four steps replace it. Its CSS (`.demo-inbox-row` and related rules in `globals.css`) is still there and can be removed later.

## Not yet verified

- Real iPhone Safari. Tested at phone size in Chromium only.
- Performance (Lighthouse) against the current homepage.
