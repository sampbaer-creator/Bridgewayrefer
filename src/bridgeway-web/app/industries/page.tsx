export const metadata = { title: "Industries", alternates: { canonical: "/industries" } };

const industries = [
  { slug: "dental", title: "Dental and orthodontics", copy: "Track introductions from referring dentists.", image: "/photos/journey-dental.webp" },
  { slug: "healthcare", title: "Healthcare", copy: "Give your front desk a clear next step.", image: "/photos/office.jpg" },
  { slug: "trades", title: "Trades", copy: "Turn a contractor’s introduction into a call.", image: "/photos/journey-trades.webp" },
];

export default function IndustriesPage() {
  return <main id="main-content" className="journey-page journey-route">
    <div className="journey-route-inner">
      <h1 className="journey-route-title">Teams that work<br />by referral.</h1>
      <div className="mt-9 grid gap-4 md:grid-cols-3">{industries.map(({ slug, title, copy, image }) => (
        <a key={slug} href={`/industries/${slug}`} className="journey-industry">
          <img src={image} alt="" width="640" height="400" />
          <div><h2>{title} <span aria-hidden="true">↗</span></h2><p>{copy}</p></div>
        </a>
      ))}</div>
      <a className="journey-link mt-8" href="#walkthrough">Request a walkthrough <span aria-hidden="true">↗</span></a>
    </div>
  </main>;
}
