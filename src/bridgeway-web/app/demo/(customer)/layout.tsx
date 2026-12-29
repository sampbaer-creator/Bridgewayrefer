import type { ReactNode } from "react";
/** Pages a customer sees, so they use the public styles rather than the dashboard's. */
export const metadata = { title: "Live demo", robots: { index: false, follow: false } };
export default function CustomerDemoLayout({ children }: { children: ReactNode }) { return children; }
