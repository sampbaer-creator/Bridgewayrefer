import PatientForm from "./PatientForm";
import type { PublicConfig } from "../lib/api";

export type Intake = { config: PublicConfig; code: string } | { unavailable: "invalid" | "temporary" };

export default function PublicPage({ intake }: { intake: Intake }) {
  if ("config" in intake) return <PatientForm config={intake.config} code={intake.code} />;
  return <main className="bw-page bw-intake-unavailable" id="main-content">
    <section className="bw-access" aria-label="Referral form unavailable"><div className="bw-access-card">
      <p className="eyebrow">UNAVAILABLE</p><h1>Referral form unavailable</h1>
      <p className="muted">{intake.unavailable === "invalid"
        ? "This referral link is invalid or no longer accepting requests. Please contact the receiving business directly."
        : "Our service is temporarily unavailable. Please try again shortly."}</p>
      <p><a href="/privacy">Privacy notice</a></p>
    </div></section>
  </main>;
}
