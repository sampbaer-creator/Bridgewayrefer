import StaffDashboard from "../../components/StaffDashboard";
import LocalPreviewBanner from "../../components/LocalPreviewBanner";
import { headers } from "next/headers";
export const metadata = { title: "Referral dashboard" };
export default async function StaffPage() {
  const localPreview = process.env.NODE_ENV === "development"
    && (await headers()).get("x-bridgeway-local-preview") === "staff";
  return <>
    {localPreview && <LocalPreviewBanner area="staff" />}
    <StaffDashboard />
  </>;
}
