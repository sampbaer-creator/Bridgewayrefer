import "../workspace-phase-one.css";
import "../staff/workspace-overview.css";
import "../staff/workspace-sections.css";
import "../dashboard-classic.css";
import "./sales.css";
import type { ReactNode } from "react";
import MotionProvider from "../../components/MotionProvider";
export const metadata = { title: "Sales", robots: { index: false, follow: false } };
export default function PrivateLayout({ children }: { children: ReactNode }) { return <MotionProvider>{children}</MotionProvider>; }
