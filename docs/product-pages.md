# Product pages (draft for founder review)

Pages under How it works that show what a customer gets. The homepage is unchanged.

| Page | What it shows |
|---|---|
| `/how-it-works` | Same hero and steps as before. The small demo is replaced by the full tour: a card, a phone and the dashboard, connected, following one referral from tap to dashboard. |
| `/how-it-works/dashboard` | The business dashboard with sample data: Overview, Referrals and Network. |
| `/how-it-works/nfc-cards` | Metal and wood cards, and a card designer (name, logo, material, front and back). |
| `/preview/dashboard` | The sample dashboard itself. It is framed by the pages above and is not indexed. |

In the header, **How it works** is now a dropdown (Overview, Dashboard demo, NFC cards), built the same way as About.

## How it stays accurate

- **Same dashboard.** Overview renders the real `WorkspaceOverview` and `DashboardMetric` components. Referrals and Network use the same markup and classes as `StaffDashboard.tsx`, so they pick up the same styles. If those two screens change in the real dashboard, update `components/SampleDashboard.tsx` to match.
- **Same rules.** "Needs attention" uses the real inbox rule: open referrals that are new, unassigned or overdue. Next-action wording is copied from the real inbox.
- **Consistent numbers.** The selected month's totals are calculated from the individual sample referrals (`lib/sample-dashboard.ts`), so the KPI cards, chart, partner tables and inbox always agree, including after the tour adds its referral.

## Data isolation

- The sample dashboard never calls `/api`, needs no sign-in, and has no real customer or patient data. A test checks that no API request is made.
- Changes a visitor makes (status, assignee, the tour's referral) live only in that browser tab.
- Uploaded logos are read in the browser and kept in `sessionStorage` for that tab. They are never uploaded.
- Only `/preview/dashboard` may be shown in a frame, and only by this site (`X-Frame-Options: SAMEORIGIN`, `frame-ancestors 'self'`). Every other page still blocks framing.

## Analytics

These events go through the existing consent-gated `trackEvent`. They carry only the kind of action, never names, logos or typed text:
`dashboard_preview_interaction`, `report_period_select`, `chart_interaction`, `nfc_material_select` (material only), `logo_preview_complete`, `demo_referral_complete`.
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
