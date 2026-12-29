import "../../workspace-phase-one.css";
import "../../staff/workspace-overview.css";
import "../../staff/workspace-sections.css";
import "../../dashboard-classic.css";
import "../../sales/sales.css";
import type { ReactNode } from "react";
import MotionProvider from "../../../components/MotionProvider";

/** Same styles as the sales page. */
export const metadata = { title: "Practice sales page", robots: { index: false, follow: false } };
export default function SalesDemoLayout({ children }: { children: ReactNode }) { return <MotionProvider>{children}</MotionProvider>; }
