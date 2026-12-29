import type { ReactNode } from "react";

/** An admin section that opens and closes. `note` stays visible when closed, so put problems there too. */
export default function AdminDropdown({ title, note, defaultOpen = false, children }: { title: string; note?: ReactNode; defaultOpen?: boolean; children: ReactNode }) {
  return <details className="admin-onboarding-form admin-dropdown" open={defaultOpen}>
    <summary><h3>{title}</h3>{note && <span className="muted">{note}</span>}</summary>
    <div className="admin-dropdown-body">{children}</div>
  </details>;
}
