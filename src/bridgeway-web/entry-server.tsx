import { renderToString } from "react-dom/server";
import { Application, intakePath, metadataFor, privatePath, statusFor, type PageData } from "./routes";
import { loadIntake } from "./lib/load-intake";
import { publicPaths, siteDescription, siteOrigin } from "./lib/site";

const defaultTitle = "Referral tracking and NFC cards | BridgeWay";
const escape = (value: string) => value.replace(/[&<>"']/g, character => (
  { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[character]!
));

export { publicPaths, siteOrigin };

export async function render(url: URL, template: string) {
  const pathname = url.pathname.replace(/\/+$/, "") || "/";
  const data: PageData = { pathname };
  if (pathname === "/admin") data.signInFailed = url.searchParams.get("error") === "signin";
  const match = intakePath.exec(pathname);
  if (match) {
    let id = "";
    try { id = decodeURIComponent(match[2]); } catch { /* Invalid encoded identifier. */ }
    data.intake = await loadIntake(match[1] === "p" ? { businessId: id } : { code: id });
  }
  const status = statusFor(pathname);
  const metadata = metadataFor(pathname);
  const noIndex = privatePath.test(pathname) || metadata.robots?.index === false || status === 404;
  const title = metadata.title?.includes("BridgeWay") ? metadata.title : metadata.title ? metadata.title + " | BridgeWay" : defaultTitle;
  const description = metadata.description ?? siteDescription;
  const canonical = metadata.alternates?.canonical;
  const head = [
    `<title>${escape(title)}</title>`,
    `<meta name="description" content="${escape(description)}">`,
    noIndex ? '<meta name="robots" content="noindex, nofollow">' : "",
    canonical ? `<link rel="canonical" href="${escape(siteOrigin + (canonical === "/" ? "" : canonical))}">` : "",
    `<meta property="og:title" content="${escape(title)}"><meta property="og:description" content="${escape(description)}">`,
    `<meta property="og:type" content="website"><meta property="og:site_name" content="BridgeWay"><meta property="og:image" content="${siteOrigin}/share.png">`,
    '<meta name="twitter:card" content="summary_large_image">',
    process.env.GOOGLE_SITE_VERIFICATION ? `<meta name="google-site-verification" content="${escape(process.env.GOOGLE_SITE_VERIFICATION)}">` : "",
  ].join("\n");
  const serialized = JSON.stringify(data).replace(/</g, "\\u003c");
  return {
    status,
    noIndex,
    html: template.replace("<!--metadata-->", () => head)
      .replace("<!--app-->", () => renderToString(<Application data={data} />))
      .replace("<!--page-data-->", () => `<script id="page-data" type="application/json">${serialized}</script>`),
  };
}
