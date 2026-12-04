import { apiOrigin } from "./api-origin";
import type { Intake } from "../components/PublicPage";
import type { PublicConfig } from "./api";

export async function loadIntake(props: { code: string } | { businessId: string }): Promise<Intake> {
  const path = "businessId" in props
    ? "/api/public/businesses/" + encodeURIComponent(props.businessId) + "/patient-form"
    : "/api/public/cards/" + encodeURIComponent(props.code);
  const valid = "businessId" in props ? /^[A-Za-z0-9_-]{1,80}$/.test(props.businessId) : /^[A-Za-z0-9_-]{8,80}$/.test(props.code);
  if (!valid) return { unavailable: "invalid" };
  try {
    const response = await fetch(new URL(path, apiOrigin()), { cache: "no-store", signal: AbortSignal.timeout(15000) });
    if (response.status === 404) return { unavailable: "invalid" };
    if (response.ok && "businessId" in props) {
      const { form, code } = await response.json() as { form: PublicConfig; code: string };
      return { config: form, code };
    }
    if (response.ok && "code" in props) return { config: await response.json() as PublicConfig, code: props.code };
  } catch { /* Use the temporary outage state when the upstream is unavailable. */ }
  return { unavailable: "temporary" };
}
