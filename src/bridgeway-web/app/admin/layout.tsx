import "../workspace-phase-one.css";
import "./platform-console.css";
import "./outreach.css";
import "../dashboard-classic.css";
import type { ReactNode } from "react";
import MotionProvider from "../../components/MotionProvider";
export const metadata = { robots: { index: false, follow: false } };
export default function PrivateLayout({ children }: { children: ReactNode }) { return <MotionProvider>{children}</MotionProvider>; }
