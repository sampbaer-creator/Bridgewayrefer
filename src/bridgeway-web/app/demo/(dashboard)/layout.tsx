import "../../workspace-phase-one.css";
import "../../staff/workspace-overview.css";
import "../../staff/workspace-sections.css";
import "../../dashboard-classic.css";
import type { ReactNode } from "react";
import MotionProvider from "../../../components/MotionProvider";

/** Same styles as the staff dashboard. */
export const metadata = { title: "Dashboard demo", robots: { index: false, follow: false } };
export default function DemoLayout({ children }: { children: ReactNode }) { return <MotionProvider>{children}</MotionProvider>; }
