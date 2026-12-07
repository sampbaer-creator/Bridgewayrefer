import PublicPage from "../../../components/PublicPage";

export const metadata = { title: "Referral form", robots: { index: false, follow: false } };

export default async function BusinessPatientPage({ params }: { params: Promise<{ businessId: string }> }) {
  const { businessId } = await params;
  return <PublicPage businessId={businessId} />;
}
