# Design rules

One set of rules for the public site, the dashboards and the forms. The values live in `src/bridgeway-web/app/tokens.css`.

| Rule | Public site | Dashboard, admin, sales | Sign-in, signup, referral form |
|---|---|---|---|
| Visual hierarchy | Yes | Yes | Yes |
| 8-point grid | Yes | Yes | Yes |
| Type scale | Yes | Yes | Yes |
| Full-width photo hero | Yes | No | No |
| Layered glass | Over photos only | No | No |
| Ambient light | Yes, softly | No | No |

## Hierarchy
- One filled button per screen or panel. The header button is an outline while the hero's own button is showing.
- Dashboard order: page title (24), key numbers (32), panel titles (16), rows (14). Only the main number card has a colored top bar.
- Red (`--error-ink`) is for errors and falling numbers. Teal is for buttons and links.

## Spacing
- Use 8, 16, 24, 32, 40, 48, 64, 80, 96 or 128px. Use 4 and 12 inside small controls and table rows.
- Borders and nudges of 1 to 3px are fine. Fluid `clamp()` spacing may also end on another multiple of 8.

## Type
- Use the `--text-*` sizes. Dashboard: 12, 14, 16, 20, 24, 32. Public site: 12, 14, 16, 18, 24, 32, plus `--text-section` and `--text-hero`. 48 is only for prices.
- Nothing under 12px, except text drawn inside a picture of a phone or an NFC card.
- Form fields are 16px on phones, or iPhones zoom in when you tap one.
- Text contrast is at least 4.5:1, or 3:1 for 24px and larger. `#698B98` on white is only 3.6:1, so use it for decoration.

## Glass
- Two strengths: clear over a photo hero, frosted after scrolling and in menus. Small labels on photos may use it too.
- Never behind paragraphs, forms or tables. Blur is 16px at most.
- Put the header's blur on `::before`. On the header itself, it breaks the blur and position of the menus inside it in Safari.
- Glass turns solid for reduced transparency, higher contrast and forced colors.

## Light
- At most two glows in a section, one sand and one slate, made from gradients. They hold still for reduced motion.

## Check
`npm run check:design` fails when a stylesheet leaves the spacing or type scale. It also runs in the Verification gate.
For a deliberate exception, add the reason on the same line: `/* off-scale: why */`.

When you add a hero photo, check that the white text over it is still readable.
