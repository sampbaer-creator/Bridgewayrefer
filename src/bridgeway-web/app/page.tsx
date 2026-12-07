import HomepageExperience from "../components/HomepageExperience";
import MotionProvider from "../components/MotionProvider";

export const metadata = { title: "Referral Tracking Software & NFC Referral Cards", alternates: { canonical: "/" } };

export default function HomePage() {
  return <MotionProvider><HomepageExperience /></MotionProvider>;
}
