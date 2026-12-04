import { ArrowUpRight, ClipboardCheck, ContactRound, ScanLine } from "lucide-react";

export const metadata = { title: "How referral tracking works", alternates: { canonical: "/how-it-works" } };

const steps = [
  { icon: ScanLine, title: "Give each partner a card", copy: "Assign a card or QR link to each referring office or contractor. BridgeWay keeps the source attached to the referral." },
  { icon: ContactRound, title: "Let customers share their details", copy: "A tap or scan opens a short form. Customers can send their contact details directly to your team." },
  { icon: ClipboardCheck, title: "Assign follow-up and record the outcome", copy: "Your team sees who sent the referral, takes ownership of the next call, and records what happened." },
];

export default function Page() {
  return <main id="main-content" className="marketing-guide journey-page journey-route">
    <div className="journey-route-inner grid gap-10 md:grid-cols-[.9fr_1.1fr] md:gap-20">
      <header className="self-start md:sticky md:top-28">
        <h1 className="max-w-[11ch] text-[clamp(3rem,6vw,5.5rem)] leading-none tracking-[-.065em]">From tap to follow-up.</h1>
        <p className="my-6 max-w-sm text-lg">See how an introduction reaches the right person on your team.</p>
        <a className="marketing-cta" href="/industries">Explore industries <ArrowUpRight size={16} aria-hidden="true" /></a>
      </header>
      <ol className="grid list-none gap-4 p-0">{steps.map(({ icon: Icon, title, copy }, index) => (
        <li key={title} className="guide-step rounded-3xl p-6 md:p-8">
          <div className="mb-6 flex items-center justify-between"><Icon size={28} aria-hidden="true" /><span>Step {index + 1}</span></div>
          <h2 className="mb-2 text-2xl tracking-tight">{title}</h2><p>{copy}</p>
        </li>
      ))}</ol>
    </div>
  </main>;
}
