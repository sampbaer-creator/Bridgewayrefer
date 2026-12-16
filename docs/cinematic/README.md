# Crossing · review cut

## Direction

|Concept|Brand and visual treatment|Cost and mobile tradeoff|
|---|---|---|
|Crossing, selected|Water at sunset, suspension cables, engraved mark, one handoff|Native scrolling and responsive stills keep the first action available. Low implementation cost.|
|Material study|Macro turntable with physical samples under moving light|Strong product detail but requires calibrated samples. High GPU and production cost.|
|Follow the referral|Pinned continuous camera from phone to board|Clear workflow once validated. Scroll capture makes touch navigation harder. Highest test burden.|

The selected cut connects the bridge towers to the mark already on the metal card. Keep the existing heading, links, order, typography and palette. No product claims change.

## Discovery and checkpoints

The public Chrome sweep covered 22 static routes at 390×844, 768×1024 and 1440×900. All returned 200. The audit opens the phone preview and captures the sample dashboard. It excludes protected, account-specific and token routes. Status and geometry checks cannot establish usability. The baseline mobile phone mark overlapped the clock and long centered content could clip. The cookie panel can obscure the lower demo. Preserve the consent controls.

See [motion inventory](motion.md) and [reference samples](references.md). SiteMotion, MotionProvider, DashboardMotion, HeroCables, BridgePhoto, NfcCard and the existing preview remain in place. The reference pass sampled markup and source symbols. It does not verify the external sites' camera paths, media timing, keyboard behavior, reduced motion or field performance. No third-party artwork, code or copy was brought into the UI. Check original media rights before distributing a standalone film.

## Motion rules

1. Functional controls respond immediately. Keep existing loading feedback and keyboard focus. Never defer navigation for an exit.
2. Preserve existing hover and press styles. Use the existing Motion presets for new UI transitions. Avoid springs on text and data entry.
3. Keep the seven-second guided preview and manual takeover. Replace looping card float with one 1.8-second perspective settle on entry. Tie a 900 ms contact pulse to the form state. Avoid stagger inside the dashboard.
4. Hold the site photo for 11 seconds and dissolve over 2.2 seconds on home. Native scrolling stays independent. Pause rotation outside the viewport and in hidden tabs. Reduced motion and supported data saver default to the underlying image. No video autoplay or new media requests for a film. A manual pause for all decorative motion remains open.

## Review footage and reproduction

From src/bridgeway-web with Python 3.11, Chrome and an isolated environment containing playwright, pillow and imageio-ffmpeg, run the following. The optional research probe uses requests and beautifulsoup4.

~~~sh
python ../../docs/cinematic/audit.py before https://bridgewayrefer.com
python ../../docs/cinematic/takes.py https://bridgewayrefer.com
python ../../docs/cinematic/render.py
~~~

The render reads public/photos/heroes/bridge-home-1920.webp and bridge-home-clifton-1920.webp, public/brand-logo.png, four public demo crops in takes and both dashboard viewport PNGs in before. Keep outputs local. Review any refreshed captures for sample-only content. The scripts use the public marketing preview exclusively for the tap sequence. Do not supply customer URLs.

|Seconds|Material|
|---|---|
|0–8.5|Two scenic stills with slow optical push and dissolve|
|8.5–12|Metal card and bridge mark|
|12–17.5|Phone approaches and contact cue|
|17.5–24|Preview form and handoff confirmation|
|24–28.5|Independent sample dashboard overview|
|28.5–32|Brand logo|

Exports are silent H.264 at 24 fps, 1280×720 or 720×1280, CRF 15 review masters and CRF 23 fast-start copies. Hero and NFC use periodic motion. Pillow and FFmpeg keep composition outside Next.js. Remotion would add a separate React render environment and requires license review. No runtime dependency or hosting change.

## Review and rollback

Run npm ci, npm run build and npm start in src/bridgeway-web. Repeat audit.py with after and the local origin. Check the first CTA immediately, observe one transition, scroll away, return, change motion preferences and operate the preview by keyboard. Verify physical iPhone Safari, low power mode, screen reader announcements, bandwidth, frame pacing and interaction latency before approval. Confirm a sanctioned synthetic end-to-end fixture before filming referral arrival, status changes, notes and reporting. The current cut cannot establish those events or native NFC behavior.

Only HomepageExperience.tsx, its CSS module and RotatingPhotos.tsx change runtime behavior. The other files are review notes and offline tools. Close the draft to discard, or revert its commit on a new review branch. No database, infrastructure or media migration.
