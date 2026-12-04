import { type ComponentType } from "react";
import Layout from "./app/layout";
import NotFound from "./app/not-found";
import AdminConsole from "./components/AdminConsole";
import PublicPage, { type Intake } from "./components/PublicPage";
import { Pathname } from "./lib/location";

type Metadata = { title?: string; description?: string; alternates?: { canonical?: string }; robots?: { index?: boolean } };
const pages = import.meta.glob<{ default: ComponentType; metadata?: Metadata }>([
  "./app/**/page.tsx",
  "!./app/admin/page.tsx",
  "!./app/r/**",
  "!./app/p/**",
], { eager: true });

export type PageData = { pathname: string; signInFailed?: boolean; intake?: Intake };
export const privatePath = /^\/(?:staff|admin|r|p|signup|sign-in|onboard)(?:\/|$)/;
export const intakePath = /^\/(r|p)\/([^/]+)$/;

function findPage(pathname: string) {
  return pages[pathname === "/" ? "./app/page.tsx" : `./app${pathname}/page.tsx`];
}

export function metadataFor(pathname: string): Metadata {
  if (pathname === "/admin") return { title: "Platform admin" };
  if (intakePath.test(pathname)) return { title: "Referral form" };
  return findPage(pathname)?.metadata ?? { title: "Page not found" };
}

export function statusFor(pathname: string) {
  return pathname === "/admin" || intakePath.test(pathname) || findPage(pathname) ? 200 : 404;
}

export function Application({ data }: { data: PageData }) {
  const { pathname, intake, signInFailed } = data;
  const Page = findPage(pathname)?.default ?? NotFound;
  return <Pathname.Provider value={pathname}><Layout>
    {pathname === "/admin" ? <AdminConsole signInFailed={!!signInFailed} /> : intake ? <PublicPage intake={intake} /> : <Page />}
  </Layout></Pathname.Provider>;
}
