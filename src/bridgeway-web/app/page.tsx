export const metadata = { title: "BridgeWay | Referrals, followed through", alternates: { canonical: "/" } };

export default function HomePage() {
  return <main id="main-content" className="marketing-home journey-page">
    <div className="journey-camera" aria-hidden="true">
      <img src="/photos/bridge-crossing.webp" alt="" fetchPriority="high" />
    </div>
    <section id="journey-start" className="photo-hero journey-scene text-white" aria-labelledby="hero-title">
      <div className="photo-hero-copy mx-auto w-full max-w-[1440px]">
        <h1 id="hero-title">Referrals, <br />followed through.</h1>
        <p>Give partners a card to share. See who sent each referral, assign the follow-up, and track what happens next.</p>
        <div className="journey-actions">
          <a className="marketing-cta" href="#walkthrough">Request a walkthrough <span aria-hidden="true">↗</span></a>
          <a className="journey-link" href="/how-it-works">Explore <span aria-hidden="true">→</span></a>
        </div>
      </div>
    </section>
  </main>;
}
