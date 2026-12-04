import { readFile } from "node:fs/promises";
import { createServer } from "node:http";
import express from "express";
import { createProxyMiddleware } from "http-proxy-middleware";

const production = process.env.NODE_ENV === "production" || process.argv.includes("--production");
const option = flag => {
  const index = process.argv.indexOf(flag);
  return index < 0 ? undefined : process.argv[index + 1];
};
const host = option("--hostname") || process.env.HOSTNAME || "0.0.0.0";
const port = Number(option("--port") || process.env.PORT || 3000);
const upstream = process.env.BRIDGEWAYREFER_API_ORIGIN || process.env.BRIDGEWAY_API_ORIGIN || "http://127.0.0.1:5180";
const app = express();
app.disable("x-powered-by");
const server = createServer(app);

app.use((req, res, next) => {
  res.set({
    "Strict-Transport-Security": "max-age=31536000",
    "X-Content-Type-Options": "nosniff",
    "X-Frame-Options": "DENY",
    "Referrer-Policy": "same-origin",
    "Cache-Control": "no-store",
    "Content-Security-Policy": `default-src 'self'; script-src 'self' 'unsafe-inline'${production ? "" : " 'unsafe-eval'"} https://www.googletagmanager.com; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob: https:; font-src 'self' data:; connect-src 'self' https://www.googletagmanager.com https://*.google-analytics.com https://*.analytics.google.com https://login.microsoftonline.com https://*.ciamlogin.com https://api.stripe.com; frame-ancestors 'none'; base-uri 'self'; form-action 'self' https://login.microsoftonline.com https://*.ciamlogin.com; object-src 'none'${production ? "; upgrade-insecure-requests" : ""}`,
  });
  next();
});

app.get("/staff/login", (req, res, next) => req.originalUrl.includes("?") ? next() : res.redirect("/sign-in"));
app.use(createProxyMiddleware({
  target: upstream,
  changeOrigin: true,
  pathFilter: pathname => /^\/(?:api(?:\/|$)|health(?:\/|$)|staff\/login$|admin\/login$|signin-(?:oidc|google|mailbox)$)/.test(pathname),
}));

const redirects = new Map([
  ["/pricing", "/#walkthrough"],
  ["/guides/nfc-referral-cards", "/blog/nfc-referral-cards"],
  ["/compare/spreadsheet", "/how-it-works"],
  ["/referral-tracking-system", "/how-it-works"],
  ["/referral-management-software", "/how-it-works"],
  ["/referral-tracking-software", "/how-it-works"],
]);
app.use((req, res, next) => {
  const destination = redirects.get(req.path) ?? (/^\/guides(?:\/|$)/.test(req.path) ? "/blog" : undefined);
  if (destination && ["GET", "HEAD"].includes(req.method)) return res.redirect(308, destination);
  next();
});

const vite = production ? null : await (await import("vite")).createServer({ server: { middlewareMode: true, hmr: { server } } });
if (vite) app.use(vite.middlewares);
else app.use(express.static("dist/client", { index: false }));

const template = await readFile(production ? "dist/client/index.html" : "index.html", "utf8");
const built = production ? await import("./dist/server/entry-server.js") : null;
const loadRender = () => built ?? vite.ssrLoadModule("/entry-server.tsx");

app.get("/robots.txt", async (_req, res) => {
  const { siteOrigin } = await loadRender();
  res.type("text").send(`User-agent: *\nAllow: /\nDisallow: /api/\nDisallow: /health/\nSitemap: ${siteOrigin}/sitemap.xml\n`);
});
app.get("/sitemap.xml", async (_req, res) => {
  const { publicPaths, siteOrigin } = await loadRender();
  res.type("xml").send(`<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${publicPaths.map(path => `<url><loc>${siteOrigin}${path}</loc></url>`).join("")}</urlset>`);
});
app.get("/{*path}", async (req, res) => {
  try {
    const { render } = await loadRender();
    const html = vite ? await vite.transformIndexHtml(req.originalUrl, template) : template;
    const page = await render(new URL("http://localhost" + req.originalUrl), html);
    if (page.noIndex) res.set("X-Robots-Tag", "noindex, nofollow");
    res.status(page.status).type("html").send(page.html);
  } catch (error) {
    vite?.ssrFixStacktrace(error);
    console.error(error);
    res.status(500).type("text").send("BridgeWay is temporarily unavailable.");
  }
});
server.listen(port, host, () => console.log(`BridgeWay listening on http://${host}:${port}`));
