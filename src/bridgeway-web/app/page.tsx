import HomepageExperience from "../components/HomepageExperience";
import MotionProvider from "../components/MotionProvider";

import { pageMetadata } from "../lib/seo";
import { siteDescription } from "../lib/site";

export const metadata = pageMetadata("Referral Tracking Software & NFC Referral Cards for Business | BridgeWay Refer", siteDescription, "/", { absoluteTitle: true });

export default function HomePage() {
  return <MotionProvider><HomepageExperience /></MotionProvider>;
}
