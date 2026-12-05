# BridgeWay redesign audit

The review covered the public site, both UI lab screens, staff and platform admin, and the referral intake routes. The component map guided where to reuse an interaction. The current site supplied the copy, brand palette, and type. Authenticated staff and admin screens were exercised locally with synthetic fixtures. A signed-in, read-only review of the live admin confirmed the Businesses view includes the operations sidebar, four summary metrics, searchable workspace directory, attention and billing summaries, and platform activity. The local redesign keeps that reading order and adds rounded rails and metric icons from the lab pattern.

| Area | What the audit found | Change |
| --- | --- | --- |
| Homepage and UI lab homepage | Both routes already render the same homepage component in different modes. | Shared the walkthrough link with the product pages and restored the lab label for the existing Blur Fade entrance. |
| How it works and industry pages | The photo-led covers used different button and surface treatments from the homepage. The dental page had no contextual image. | Used the shared walkthrough link, rounded covers, and responsive photo sizing. Added an existing practice photo to the dental page. |
| Our story, journal, FAQ, contact, policies, and calculators | Content pages used several unrelated panel styles. The FAQ affordance was browser-dependent. | Unified the editorial panels, paired contact actions with Lucide icons, kept native FAQ disclosure with a visible chevron, and added existing photos to the story and NFC guide. |
| Account and public intake | Access and intake screens used a separate card treatment. The staff route briefly rendered without a main landmark during invitation detection. | Matched card surfaces and rendered the existing staff loading state immediately. Public forms retain their existing field and submission flows. |
| Staff and platform admin | The lab put icons on metric cards and used separated navigation and content surfaces. Staff also had a custom SVG path set. | Added Lucide metric icons, rounded the desktop rails, aligned the panel treatments, and replaced staff navigation paths with Lucide icons. |
| UI lab dashboard | The prototype used a separate palette and very small labels. It also had its own ticker. | Applied BridgeWay tokens and DM Sans, increased small labels, wrapped narrow-screen control groups, and shared the product ticker. Reduced motion displays the final count immediately. |

How it works, Healthcare, Dental, and Trades now use full-width bridge photography and the homepage's scroll-driven image movement. Their content and walkthrough form share the Blur Fade treatment. The Story page uses the new stone bridge photo. Five of the supplied photos have resized WebP copies served through Next.js Image. Reduced motion turns off the scroll-linked movement and section entrances.

## Where the lab components run

| Lab component | Application implementation |
| --- | --- |
| 01 Beam and 02 iPhone mockup | The public homepage shares the lab demonstration. The referral and industry pages show a separate interactive handoff example. The examples use synthetic data. |
| 03 Cards carousel | The public homepage shares the lab's story carousel. Industry pages keep their own workflow content. |
| 04 Glass button and 05 Hover button | The homepage and referral landing pages use the walkthrough link. The story tiles use the hover pattern. |
| 06 Blur Fade and 07 Icon toolbar | Blur Fade runs on public sections, documents, and the walkthrough. The public homepage has the contact, scroll-to-top, and copy toolbar. |
| 08 Number ticker and 09 Animated list | Real staff and admin metrics use the shared counter. Staff overview shows real recent referrals and follow-up rows. |
| 10 Popover and 14 Dialog | Staff referral details and admin previews use native dialogs with keyboard support. The lab's row-anchored popover animation remains specific to its preview. |
| 11 Animated tabs, 12 Copy, and 13 Sign out | Staff and admin use animated selection in navigation or reporting controls. Staff has copy feedback for NFC and invitation links. The shared account menu animates sign-out. |
| 15 Switch and 16 Checkbox | Staff settings uses a form-bound intake switch. Walkthrough consent and the admin create-business checkbox preserve native form semantics and add motion feedback. |
| 17 Tooltip and 18 Stepper | Real charts expose contextual information and staff overview has a setup stepper. Admin activation uses a read-only checklist derived from workspace data. |

## Public copy review

Reviewed the homepage, how-it-works and industry pages, FAQ, contact, Our Story, journal and tools, privacy and terms, account entry, and referral intake. The public site keeps the existing voice, headings, plan names, and service descriptions. Trades now uses “taps” for the NFC action, and the privacy notice points to the contact page by its correct name. The walkthrough uses the same invitation and form presentation across public routes. Production examples keep their preview wording to distinguish them from customer submissions.

## Dashboard comparison

| UI lab reference | Staff | Platform admin |
| --- | --- | --- |
| Light navigation, tinted metrics, and status colors | Light desktop navigation, color-coded metrics, partner ranking bars, and referral statuses | Light desktop navigation, color-coded business and activity metrics, and activation readiness |
| Search, status filter, and row details | Filters the recent activity list and opens the existing referral detail dialog. The full inbox retains server search. | Workspace directory retains its existing search, filters, and paging. Workspace sections use an animated selection indicator. |
| Copy confirmation and setup steps | Existing NFC and invitation copy feedback and the workspace setup stepper | NFC copy feedback and a read-only activation checklist tied to workspace data |
| Workspace picker, chart, requests, and preferences | Existing workspace switching, monthly reports, alerts, and saved preferences | Existing directory, billing, onboarding, and workspace controls |

The lab's sample referral creation, mock notifications, and sample workspace actions remain preview interactions.
