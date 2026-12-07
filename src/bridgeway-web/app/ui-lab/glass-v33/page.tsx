import { notFound } from "next/navigation";
import GlassLab from "./GlassLab";

export const metadata = { title: "BridgeWay V3.3 Glass Lab", robots: { index: false, follow: false } };

export default function Page() {
  // Development-only: never expose the design lab in a production build.
  if (process.env.NODE_ENV !== "development") notFound();
  return <GlassLab />;
}
