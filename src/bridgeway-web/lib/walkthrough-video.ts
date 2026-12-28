/**
 * The narrated product walkthrough. Shown on How it works, in the staff dashboard, and linked from the automatic
 * walkthrough reply (src/BridgeWay.Api/WalkthroughEmails.cs uses the page anchor and the still image, so keep them in step).
 * Files are cached for a month: give a replacement video a new name.
 */
export const walkthroughVideo = {
  src: "/videos/walkthrough-2026-12.mp4",
  captions: "/videos/walkthrough-2026-12.vtt",
  poster: "/photos/walkthrough-video-2026-12.webp",
  anchor: "watch",
  transcript: [
    "Imagine you’re leaving your doctor’s office with a referral to a specialist. Your doctor taps a BridgeWay card against your phone. You open the link. Your referring office is already on the form.",
    "Here’s what I see in the demo. I enter my contact information and choose the type of visit I need.",
    "Now let’s switch to your front desk. Here’s the new request under To Do. I’ll open the referral to check the request and the best time to call. I’ll assign the call to myself and reach out. Once I’ve booked the visit, I’ll change the status to Scheduled. Watch the card move.",
    "In Overview, you can compare how often people open your links with how many send requests. I’ll switch to completed referrals, then scroll down to compare your partners.",
    "In Network, you can see your referring partners and receiving offices. Here’s the card we started with. I can check where requests go and preview the form.",
    "Open Billing to see your monthly cost, check your renewal date, and find your invoices.",
    "In Settings, you can edit your practice name and welcome message. Choose where to send alerts and check your reporting time zone.",
    "Open Team to invite staff by email and review access. I can see my admin role and who has staff access.",
  ],
} as const;
