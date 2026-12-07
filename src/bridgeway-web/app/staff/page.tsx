import StaffDashboard from "../../components/StaffDashboard";
import LocalPreviewBanner from "../../components/LocalPreviewBanner";
import { headers } from "next/headers";
import { certainlySignedOut } from "../../lib/session-hint";
export const metadata = { title: "Referral dashboard" };
export default async function StaffPage() {
  const [requestHeaders, signedOut] = await Promise.all([headers(), certainlySignedOut()]);
  const localPreview = process.env.NODE_ENV === "development"
    && requestHeaders.get("x-bridgeway-local-preview") === "staff";
  return <>
    {localPreview && <LocalPreviewBanner area="staff" />}
    <StaffDashboard signedOut={!localPreview && signedOut} />
  </>;
}
