import AdminConsole from "../../components/AdminConsole";
import LocalPreviewBanner from "../../components/LocalPreviewBanner";
import { headers } from "next/headers";
import { certainlySignedOut } from "../../lib/session-hint";
export const metadata = { title: "Platform admin", robots: { index: false, follow: false } };
export default async function AdminPage({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const [params, requestHeaders, signedOut] = await Promise.all([searchParams, headers(), certainlySignedOut()]);
  const localPreview = process.env.NODE_ENV === "development"
    && requestHeaders.get("x-bridgeway-local-preview") === "admin";
  return <>
    {localPreview && <LocalPreviewBanner area="admin" />}
    <AdminConsole signInFailed={params.error === "signin"} signedOut={!localPreview && signedOut} />
  </>;
}
