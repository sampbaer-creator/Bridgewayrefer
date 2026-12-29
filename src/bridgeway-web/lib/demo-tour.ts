import { addDemoSubmission, readDemoSubmissions } from "./demo-card";

/** One stop on the guided tour of the dashboard demo. `target` is outlined once it is on the page. */
export type TourStep = { section: string; target: string; title: string; body: string; tryIt?: string; opensReferral?: boolean; sendsReferral?: boolean };

export const tourSteps: TourStep[] = [
  { section: "inbox", target: '.bw-board-column[data-column="todo"]', title: "New referrals land here", body: "When someone sends the form from a partner’s card, it shows up under To do. You can see who it is and which partner sent them.", sendsReferral: true },
  { section: "inbox", target: ".staff-referral-contact", title: "Open one to see the details", body: "Name, phone, email and what they need are all in one place. Tap the number or email to reach them.", opensReferral: true },
  { section: "inbox", target: ".bw-referral-outreach", title: "Keep track of every call", body: "Log each call, text or email. Everyone in the office can see who followed up and what happened.", tryIt: "Choose Log outreach, pick what happened and save.", opensReferral: true },
  { section: "inbox", target: ".follow-up-form", title: "Set a reminder", body: "Write the next step and a due date. If the date passes, the referral is marked Overdue so nobody is forgotten.", tryIt: "Type a next step, pick a date and save.", opensReferral: true },
  { section: "inbox", target: '.bw-board-column[data-column="progress"]', title: "Move it along", body: "Referrals go from To do, to In progress, to Completed. The whole team sees the same board.", tryIt: "Drag a referral to In progress. On a phone, press and hold it first." },
  { section: "overview", target: ".v3-report-metrics", title: "See how the month is going", body: "How many referrals came in, how many times cards were opened, how many were completed, and what still needs attention." },
  { section: "overview", target: '[aria-labelledby="v3-partner-outcomes"]', title: "Know who sends you the most", body: "Every partner is counted on their own, so you know who to thank and who to check in with." },
  { section: "network", target: '[aria-labelledby="network-cards"]', title: "Each partner has their own card", body: "That’s how the dashboard knows who sent each referral.", tryIt: "Choose Preview referral form to see what opens when a card is tapped." },
  { section: "settings", target: ".email-settings", title: "Get an email for each referral", body: "The office gets an email when a new referral comes in, so nobody has to keep checking the dashboard." },
  { section: "staff-access", target: "#staff-access .card", title: "Add your team", body: "Invite the people who follow up. Each person signs in with their own account." },
];

const people = [
  ["Nina", "Porter", "New patient exam", "After 3 pm is best."], ["Caleb", "Brooks", "Consultation", "Please text first."],
  ["Maya", "Okafor", "Cleaning", ""], ["Owen", "Hughes", "Evaluation", "Mornings work best."],
  ["Leah", "Sutton", "New patient exam", ""], ["Elliot", "Vance", "Consultation", "Free on Fridays."],
];
const cards = [["b04e6d18", "Ridgeview Pediatrics"], ["7f3a2c91", "Canyon Family Dental"], ["3c9a51f7", "Summit Physical Therapy"], ["e28d0b46", "Harbor Chiropractic"]];

/** A made-up person sends the form from a sample card. Returns what to announce. */
export function sendSampleReferral() {
  const n = readDemoSubmissions().length, [firstName, lastName, serviceType, notes] = people[n % people.length], [cardId, partner] = cards[n % cards.length];
  addDemoSubmission({
    id: "sample-" + Date.now().toString(36), cardId, createdAt: new Date().toISOString(), firstName, lastName, serviceType, notes,
    email: `${firstName}.${lastName}@example.invalid`.toLowerCase(), phone: `(555) 010-${String(150 + n % 40).padStart(4, "0")}`,
  });
  // The dashboard already looks for new referrals whenever its window gets focus.
  window.dispatchEvent(new Event("focus"));
  return `${firstName} ${lastName} just came in from ${partner}.`;
}
