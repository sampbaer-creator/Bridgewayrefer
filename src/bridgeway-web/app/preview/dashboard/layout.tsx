import "../../workspace-phase-one.css";
import "../../staff/workspace-overview.css";
import "../../staff/workspace-sections.css";
import "../../dashboard-classic.css";
import type { ReactNode } from "react";
import MotionProvider from "../../../components/MotionProvider";

/** Sample staff Overview shown inside the "What you get" page. Same styles as the real dashboard. */
export const metadata = { title: "Sample dashboard", robots: { index: false, follow: false } };
export default function SampleDashboardLayout({ children }: { children: ReactNode }) { return <MotionProvider>{children}</MotionProvider>; }
