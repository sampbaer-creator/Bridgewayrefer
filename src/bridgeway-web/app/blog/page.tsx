import PagePhoto from "../../components/PagePhoto";
import Image from "next/image";
import Link from "next/link";
import { pageMetadata } from "../../lib/seo";

export const metadata = pageMetadata(
  "Referral Tracking Guides and Tools",
  "Guides on getting referrals, setting up referral cards and tracking referral partners.",
  "/blog",
  { absoluteTitle: true },
);

const posts = [
  { href: "/blog/nfc-referral-cards", title: "Getting a referral card ready for its first handoff" },
  { href: "/blog/track-dental-referring-offices", title: "How to track referrals from referring dental offices" },
  { href: "/blog/contractor-referral-program", title: "How to run a contractor referral program you can track" },
  { href: "/blog/referral-tracking-spreadsheet", title: "BridgeWay Refer vs. a referral tracking spreadsheet" },
];

export default function Page() {
  return <main className="editorial-article" id="main-content"><PagePhoto photo="bridge-blog-viaduct" />
    <h1 className="public-eyebrow">The BridgeWay Refer journal</h1>
    <h2 className="public-headline">Referral tracking <em>guides</em></h2>
    <p>Practical guides for getting referrals and generating more of them from local partners. Start with your first NFC referral card, then learn how to track the partners who send you work.</p>
    <p>Each guide is short and practical. You will learn how to test a card before it reaches a partner, how dental practices track referring offices, and how contractors run a referral program with realtors and other trades. We also compare a shared dashboard with a referral tracking spreadsheet, so you can decide when it makes sense to switch.</p>
    <p>New to referral tracking? Start with the NFC card guide. It shows how one partner card links a referral to the person who sent it. Then pick the guide for your business. Dental and specialty practices should read the referring office guide. Home service teams should read the contractor guide.</p>
    <p>Every guide ends with a simple next step you can try this week, whether you track referrals in a spreadsheet today or not at all.</p>
    {posts.map(({ href, title }, index) => <Link className="journal-card" href={href} key={href}>
      {index === 0 && <Image src="/photos/referral-handoff.jpg" alt="A business referral card being handed to a customer" width={720} height={450} />}
      <div><h2>{title}</h2></div>
    </Link>)}
  </main>;
}
