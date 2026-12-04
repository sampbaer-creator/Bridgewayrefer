export const metadata = { title: "Referral tracking for trades teams", alternates: { canonical: "/industries/trades" } };

export default function Page() {
  return <main id="main-content" className="mx-auto max-w-6xl px-5 py-12 md:py-20">
    <section className="trades-intro rounded-[2rem] p-7 md:p-12">
      <h1 className="max-w-[13ch] text-[clamp(2.8rem,6vw,5.5rem)] leading-none tracking-[-.06em]">Keep the next job in sight.</h1>
      <p className="my-6 max-w-md text-lg">A plumber recommends your HVAC team. The homeowner scans your card, leaves their details, and your office assigns the call.</p>
      <a className="marketing-cta" href="#walkthrough">Request a walkthrough</a>
    </section>
    <section className="mt-6 grid items-center gap-6 md:grid-cols-[1.15fr_.85fr]" aria-labelledby="trade-handoff">
      <img src="/photos/trades.jpg" width="1440" height="960" alt="" className="aspect-video w-full rounded-3xl object-cover" />
      <div className="p-4 md:p-8"><h2 id="trade-handoff" className="mb-3 text-3xl tracking-tight">Know who sent the job</h2><p>Give each contractor a card of their own. When a homeowner gets in touch, their request arrives in your inbox with the source attached.</p></div>
    </section>
  </main>;
}
