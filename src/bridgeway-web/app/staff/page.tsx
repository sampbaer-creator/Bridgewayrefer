import StaffDashboard from "../../components/StaffDashboard";
import { certainlySignedOut } from "../../lib/session-hint";
export const metadata = { title: "Referral dashboard" };
export default async function StaffPage() { return <StaffDashboard signedOut={await certainlySignedOut()} />; }
