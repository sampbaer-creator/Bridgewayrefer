export const metadata = { title: "Referral tracking for healthcare teams", alternates: { canonical: "/industries/healthcare" } };

export default function Page() {
  return <main id="main-content" className="mx-auto max-w-6xl px-5 py-12 md:py-20">
    <section className="grid items-center gap-8 md:grid-cols-2">
      <img src="/photos/healthcare.jpg" width="1440" height="960" alt="" className="aspect-[4/3] w-full rounded-[2rem] object-cover" />
      <div>
        <h1 className="text-[clamp(2.6rem,5vw,5rem)] leading-none tracking-[-.06em]">A simpler office-to-office handoff.</h1>
        <p className="my-6 max-w-md text-lg">A referring office shares your card. The patient enters their contact details, and your team sees who sent them and who needs a call.</p>
        <a className="marketing-cta" href="#walkthrough">Request a walkthrough</a>
      </div>
    </section>
    <section className="guide-step mt-10 rounded-3xl p-7 md:p-10" aria-labelledby="front-desk">
      <h2 id="front-desk" className="mb-3 text-3xl tracking-tight">Give the front desk a clear next step</h2>
      <p className="max-w-2xl">Review referral requests in one inbox, assign follow-up, and record the outcome. If you work with referring dentists, see how to set up a pilot with five offices.</p>
      <a className="mt-4 inline-block font-semibold" href="/industries/dental">Referral tracking for dental practices →</a>
    </section>
  </main>;
}
