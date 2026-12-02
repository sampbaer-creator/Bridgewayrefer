type Section = { title: string; copy: string };
type PageLink = { href: string; label: string };
type GrowthPage = {
  title: string;
  seoTitle?: string;
  description: string;
  sections: Section[];
  related: string[];
  sources?: PageLink[];
  example?: { recipient: string; partner: string; fields: string[] };
};

const specialtySetup = {
  title: "Set up the card before handing it out",
  copy: "Assign a physical NFC card to the referring practice and receiving location in BridgeWay. Test it on a compatible phone, check the practice name on the form, and confirm a test referral reaches the right inbox. Use your existing practice workflow to exchange clinical records.",
};

export const growthPages: Record<string, GrowthPage> = {
  "dental-referral-management": {
    seoTitle: "Dental referral management software",
    title: "Dental referral management for specialist offices",
    description: "Give referring dentists NFC cards tied to their office. Track which patients request a callback and who on your team owns the follow-up.",
    sections: [
      { title: "Give each referring dentist a card", copy: "Start with the practices that already refer to you. Assign their cards to your location so the referring office is attached when a patient asks for a call." },
      { title: "Work the referrals waiting for a call", copy: "At the start of the day, filter the inbox for new or overdue referrals. Assign an owner, record the call, and set a next action for anyone you couldn't reach." },
      { title: "Review referrals by office", copy: "Compare submitted requests and recorded outcomes by referring office. Review those counts together before mailing more cards or changing who handles callbacks." },
    ],
    related: ["/digital-dental-referral-cards", "/orthodontic-referral-form", "/oral-surgery-referral-form", "/endodontic-referral-form", "/pediatric-dental-referral-form", "/tools/referral-tracker", "/bridgeway-vs-refera", "/bridgeway-vs-caselink", "/dental-marketing-ideas"],
  },
  "digital-dental-referral-cards": {
    title: "Digital dental referral cards",
    description: "Give referring dentists a physical NFC card that opens your branded callback form and keeps the referring office attached to each request.",
    sections: [
      { title: "Keep the handoff familiar", copy: "A referring dentist hands the patient a card at checkout. The patient holds it against a compatible phone, opens the form in their browser, and chooses whether to ask your office to call." },
      { title: "Test cards before giving them to partners", copy: "Give each referring practice its own card assignment. Test at least one card for each partner and receiving location. Ask the partner's front desk to practice the tap before using the cards with patients." },
    ],
    related: ["/nfc-referral-card", "/dental-referral-management", "/bridgeway-vs-bright-referral"],
  },
  "orthodontic-referral-form": {
    seoTitle: "Orthodontic referral form",
    title: "Orthodontic referral form for consultation requests",
    description: "Give general dentists a tap-to-open orthodontic callback form with the referring practice attached to each request.",
    sections: [
      { title: "From the general dentist to your scheduling team", copy: "When a dentist recommends an orthodontic consultation, their front desk can give the family your NFC card. The person requesting the appointment enters a callback number. Your scheduling team can see which office introduced them." },
      { title: "Give each request a next step", copy: "Assign the call to a coordinator. After they reach the family, record the outcome or set a date for another attempt." },
      specialtySetup,
    ],
    example: { recipient: "Juniper Orthodontics", partner: "Maple Family Dental", fields: ["Name", "Callback phone", "Email", "Permission to contact"] },
    related: ["/dental-referral-management", "/digital-dental-referral-cards", "/bridgeway-vs-bright-referral"],
  },
  "oral-surgery-referral-form": {
    title: "Oral surgery referral form for callback requests",
    description: "Route oral surgery callback requests from a physical NFC card to the receiving office and preserve the referring dentist's name.",
    sections: [
      { title: "Route each card to the right location", copy: "If your surgical group has two offices, assign cards to the location each referring practice normally uses. A practice that sends patients to both can have a separate card assignment for each receiving office." },
      { title: "Keep scheduling and records on their usual paths", copy: "Use the card for a request to speak with your scheduling team. Exchange imaging, records, and case details through the practice systems your offices already use." },
      specialtySetup,
    ],
    example: { recipient: "Juniper Oral Surgery", partner: "Maple Family Dental", fields: ["Name", "Callback phone", "Email", "Permission to contact"] },
    related: ["/dental-referral-management", "/bridgeway-vs-caselink", "/security"],
  },
  "endodontic-referral-form": {
    seoTitle: "Endodontic referral form",
    title: "Endodontic referral form for specialist callbacks",
    description: "Let patients request a call from your endodontic office after a general dentist hands them an NFC referral card.",
    sections: [
      { title: "Start the handoff at the referring office", copy: "The general dentist recommends a consultation and hands the patient a card. The patient taps it and supplies a number for the specialist's scheduling team. The receiving team sees the general dentist's practice alongside the callback request." },
      { title: "Work through missed calls", copy: "When the first call goes unanswered, record the attempt and set a follow-up date. The next coordinator can see the record and continue from there." },
      specialtySetup,
    ],
    example: { recipient: "Juniper Endodontics", partner: "Maple Family Dental", fields: ["Name", "Callback phone", "Email", "Permission to contact"] },
    related: ["/dental-referral-management", "/digital-dental-referral-cards", "/security"],
  },
  "pediatric-dental-referral-form": {
    seoTitle: "Pediatric dental referral form",
    title: "Pediatric dental referral form for parent callbacks",
    description: "Give referring offices an NFC card that opens a form for a parent or caregiver to request a callback from your pediatric dental office.",
    sections: [
      { title: "Tell the caregiver what the card opens", copy: "At checkout, ask the parent or caregiver to tap the card and provide their own contact details so your staff can reach the right person." },
      { title: "Record who will make the first call", copy: "The receiving office can identify the referring practice, assign the call, and handle questions about scheduling or records through its normal process." },
      specialtySetup,
    ],
    example: { recipient: "Juniper Pediatric Dentistry", partner: "Maple Family Dental", fields: ["Parent or caregiver name", "Callback phone", "Email", "Permission to contact"] },
    related: ["/dental-referral-management", "/digital-dental-referral-cards", "/healthcare-security-baa"],
  },
  "referral-cards": {
    seoTitle: "Referral cards for local partners",
    title: "Referral cards for businesses that work with partners",
    description: "Hand customers a physical referral card, keep track of which partner sent them, and give your team a place to follow up.",
    sections: [
      { title: "Pick the partners who already send work", copy: "Think of the office or contractor that regularly recommends you. Give them cards assigned to their business, then show them what a customer sees after tapping." },
      { title: "Tell your partners when to hand one out", copy: "A plumbing partner might hand out a card when a homeowner asks who can repair the drywall. The customer requests a call, and the receiving team can see where the introduction started." },
    ],
    related: ["/nfc-referral-card", "/digital-dental-referral-cards", "/contractor-referral-tracking"],
  },
  "nfc-referral-card": {
    seoTitle: "NFC referral cards for businesses",
    title: "NFC referral cards that open your form with a tap",
    description: "See what happens when a customer taps a physical BridgeWay NFC referral card and asks your team to contact them.",
    sections: [
      { title: "What opens on the phone", copy: "A tap on a compatible phone opens your branded referral form in the browser. The person supplies contact details and submits their request. They never need to install BridgeWay." },
      { title: "Give every partner a card assignment", copy: "Program the URL BridgeWay issues for the card. Pair it with the right partner and receiving location, then send a test request before distributing the card." },
    ],
    related: ["/blog/nfc-referral-cards", "/referral-cards", "/referral-tracking-software"],
  },
  "referral-tracking-software": {
    seoTitle: "Referral tracking software",
    title: "Referral tracking software for partner introductions",
    description: "Track who sent a referral, who owns the callback, and what happened next in BridgeWay’s shared inbox.",
    sections: [
      { title: "Track each request from the first tap", copy: "When a customer submits the form opened by a partner's NFC card, your staff can see the referring partner and receiving location in the queue." },
      { title: "Review the outcomes your team records", copy: "Filter for open requests and overdue next actions. Use the office report to review submissions and completed outcomes. Card form opens count visits, so repeat opens can appear in the totals." },
    ],
    related: ["/referral-management-software", "/tools/referral-rate", "/tools/referral-tracker"],
  },
  "referral-management-software": {
    seoTitle: "Referral management software",
    title: "Referral management software for the team doing the follow-up",
    description: "Give your team a shared place to assign referrals, keep a contact history, and manage follow-up after an NFC card handoff.",
    sections: [
      { title: "Set up your referral network", copy: "Add the receiving locations and the partners that send people your way. Issue each partner a physical NFC card tied to the correct location." },
      { title: "Make someone responsible for the next contact", copy: "Staff can assign a request, record a contact attempt, and set a next action. When another teammate picks up the referral, they can see what already happened." },
    ],
    related: ["/referral-tracking-software", "/dental-referral-management", "/referral-software-for-small-business"],
  },
  "referral-software-for-small-business": {
    seoTitle: "Referral software for small businesses",
    title: "Referral software for small businesses with local partners",
    description: "Give local partners NFC referral cards and keep every submitted callback request in one place.",
    sections: [
      { title: "Try it with the referrals you already get", copy: "Give two existing partners a card. Test both cards and choose who on your team will call back when a request comes in." },
      { title: "Check the handoff after the first month", copy: "Review which partners sent requests and whether anyone is still waiting for a call. Use that conversation to decide which partner should get cards next." },
    ],
    related: ["/referral-cards", "/contractor-referral-tracking", "/med-spa-referral-tracking", "/real-estate-referral-tracking", "/compare-referral-software"],
  },
  "contractor-referral-tracking": {
    title: "Contractor referral tracking for trade partners",
    description: "Keep referrals from other contractors attached to the partner and give dispatch a clear callback queue.",
    sections: [
      { title: "Capture the introduction at the jobsite", copy: "After a leak repair, a plumber hands the homeowner a restoration company's NFC card. The homeowner requests a callback, and the restoration dispatcher sees which plumber sent the job." },
      { title: "Give dispatch the next action", copy: "Assign the request to the person covering that service area. Record the call and set a next step if the homeowner needs time to decide." },
    ],
    related: ["/industries/trades", "/referral-tracking-software", "/compare-referral-software"],
  },
  "med-spa-referral-tracking": {
    seoTitle: "Med spa referral tracking",
    title: "Med spa referral tracking for consultation callbacks",
    description: "Let partner businesses share an NFC card that opens a call request for your front desk.",
    sections: [
      { title: "Give local partners a simple handoff", copy: "A partner can hand someone your card when they ask how to schedule a consultation. The person taps, enters their own contact details, and sends your front desk a request." },
      { title: "Keep the first call with your front desk", copy: "Assign the call to a coordinator who can explain scheduling. Keep consultation notes and treatment information in your practice's usual systems." },
    ],
    related: ["/industries/healthcare", "/healthcare-security-baa", "/nfc-referral-card"],
  },
  "real-estate-referral-tracking": {
    seoTitle: "Real estate referral tracking",
    title: "Real estate referral tracking for local introductions",
    description: "Use partner-assigned NFC cards to capture callback requests and track who will contact each prospect.",
    sections: [
      { title: "Capture an in-person introduction", copy: "When someone wants to speak with your team, an event host or local partner can hand them a card. The recipient taps and asks for a call using their own details." },
      { title: "Send the callback to the right person", copy: "The team sees where the introduction came from and assigns a follow-up owner. Contact the prospect through your normal process and record the next action in the inbox." },
    ],
    related: ["/referral-software-for-small-business", "/referral-tracking-software"],
  },
  "bridgeway-vs-bright-referral": {
    title: "BridgeWay vs Bright Referral",
    description: "Compare how BridgeWay and Bright Referral route in-person dental introductions from a physical card to the receiving office.",
    sections: [
      { title: "Both start with a physical card", copy: "Bright Referral uses Bright Cards that referring dentists can tap to a patient's phone. Its setup documentation describes creating referral source profiles and linking cards in its iPhone app." },
      { title: "Check what your front desk needs", copy: "BridgeWay assigns NFC cards to a partner and receiving location. Staff work submitted callback requests from a shared queue, assign an owner, and record the next action. Bright Referral also documents an option for the referring office to leave a case message or voice memo." },
    ],
    sources: [{ href: "https://www.brightreferral.co/support-data-integrations", label: "Bright Referral card setup" }, { href: "https://www.brightreferral.co/give-referrals", label: "Bright Referral referring office workflow" }],
    related: ["/orthodontic-referral-form", "/digital-dental-referral-cards", "/bridgeway-vs-refera"],
  },
  "bridgeway-vs-refera": {
    title: "BridgeWay vs Refera",
    description: "Compare BridgeWay’s NFC callback workflow with Refera’s dental referral dashboard and OneSlip.",
    sections: [
      { title: "How the request starts", copy: "Refera offers a dental referral dashboard and OneSlip for sending and receiving referrals. In BridgeWay, the patient opens a branded callback form by tapping a physical NFC card from their referring office." },
      { title: "Compare the tier with the workflow", copy: "Refera publishes free sending and receiving options as well as paid tiers with different tracking and website features. Check the tier that covers your needs. Use a BridgeWay walkthrough to see how a front desk can assign the first call and record follow-up." },
    ],
    sources: [{ href: "https://www.refera.com/", label: "Refera product overview" }, { href: "https://learn.refera.com/article/13-how-much-does-refera-cost", label: "Refera plans" }],
    related: ["/dental-referral-management", "/bridgeway-vs-bright-referral", "/bridgeway-vs-caselink"],
  },
  "bridgeway-vs-caselink": {
    title: "BridgeWay vs CaseLink",
    description: "Compare BridgeWay’s patient callback queue with CaseLink’s shared dental case record.",
    sections: [
      { title: "What each office needs to exchange", copy: "CaseLink describes a shared case record for referrals, x-rays, messages, and outcome reports that both offices can see. BridgeWay captures a patient's request for contact and gives the receiving team a queue for follow-up." },
      { title: "Walk through one real handoff with your team", copy: "Ask who gives the patient the card, who makes the first call, and where the referring practice sends records. That will tell you whether you need an NFC intake workflow, shared case management, or both." },
    ],
    sources: [{ href: "https://www.caselink.net/dental-referral-management", label: "CaseLink shared case workflow" }],
    related: ["/dental-referral-management", "/healthcare-security-baa", "/bridgeway-vs-refera"],
  },
  "compare-referral-software": {
    seoTitle: "Compare referral software for local businesses",
    title: "BridgeWay, Referral Rock, Snoball, and Get The Referral",
    description: "Compare referral software for physical NFC handoffs, customer rewards, and home-service review campaigns.",
    sections: [
      { title: "BridgeWay for in-person partner handoffs", copy: "A customer taps a partner-assigned NFC card and requests a call. The receiving team sees where the request came from, assigns it, and records follow-up." },
      { title: "Referral Rock for running a reward program", copy: "Referral Rock describes customer, ambassador, and affiliate programs with member enrollment, tracking, and reward management." },
      { title: "Snoball for referral and review campaigns", copy: "Snoball describes setting up referral and review campaigns and integrating them with a customer's CRM." },
      { title: "Get The Referral for contractor advocates", copy: "Modernize describes a branded mobile app for home service teams, plus a wallet where advocates can receive rewards." },
    ],
    sources: [{ href: "https://referralrock.com/features/", label: "Referral Rock features" }, { href: "https://snoball.com/", label: "Snoball product overview" }, { href: "https://modernize.com/pros/get-the-referral", label: "Get The Referral product overview" }],
    related: ["/contractor-referral-tracking", "/referral-software-for-small-business", "/tools/referral-roi"],
  },
  "orthodontic-marketing-ideas": {
    seoTitle: "Orthodontic marketing for dentist referrals",
    title: "Orthodontic marketing ideas for a practice that relies on dentist referrals",
    description: "Give referring dentists a clear way to introduce patients, then review what happens from the handoff through your first contact.",
    sections: [
      { title: "Ask a referring office to show you its process", copy: "Watch what the coordinator does when a dentist recommends your practice. Find out where they keep referral materials and what they say to a parent at checkout. Bring a sample card and ask them to try the full handoff." },
      { title: "Review the first callback with your own team", copy: "Look at a week's new requests. Check how long they waited for a call and which offices are sending requests you can attribute. Fix the slowest step before adding another partner." },
    ],
    related: ["/orthodontic-referral-form", "/digital-dental-referral-cards", "/tools/referral-tracker"],
  },
  "dental-marketing-ideas": {
    seoTitle: "Dental marketing ideas for local referrals",
    title: "Dental marketing ideas for building a local referral network",
    description: "Start with the practices that already refer to you. Give them a clear handoff and a reason to keep your contact information close.",
    sections: [
      { title: "Make it clear when to refer", copy: "Give each partner a short explanation of what your team does and which location handles the first call. Share it with the coordinator as well as the doctor so both know what to say." },
      { title: "Give the coordinator one thing to hand out", copy: "Keep the NFC card where staff already hand over appointment instructions. Ask them to test the tap with you, then pick a date to check whether patients are reaching the office." },
      { title: "Compare office activity each month", copy: "Count the submitted requests and the outcomes your team actually recorded. Call a partner if they are sending patients who never appear in the queue and ask where the handoff breaks down." },
    ],
    related: ["/dental-referral-management", "/orthodontic-marketing-ideas", "/tools/referral-tracker"],
  },
  "healthcare-security-baa": {
    title: "Healthcare deployment and BAA questions",
    description: "Review BridgeWay’s referral workflow, staff access, and notification settings before discussing written terms for your healthcare deployment.",
    sections: [
      { title: "Review the information your practice would collect", copy: "Ask your team to identify which contact fields it needs, which staff should see referrals, and where it handles clinical records. Use sample data during the walkthrough." },
      { title: "Ask BridgeWay to confirm written terms", copy: "Tell us if your organization requires a Business Associate Agreement. We can review your proposed workflow, the information you intend to collect, and the terms you would need before using real patient information." },
    ],
    related: ["/security", "/privacy", "/contact"],
  },
};

export const growthPaths = Object.keys(growthPages).map(slug => "/" + slug);
