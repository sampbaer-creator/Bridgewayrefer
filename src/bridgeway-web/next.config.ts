import type { NextConfig } from "next";
const developmentScripts = process.env.NODE_ENV === "development" ? " 'unsafe-eval'" : "";
const config: NextConfig = {
  output: "standalone",
  devIndicators: false,
  async redirects() {
    return [
      { source: "/pricing", destination: "/#walkthrough", permanent: true },
      { source: "/guides/nfc-referral-cards", destination: "/blog/nfc-referral-cards", permanent: true },
      { source: "/guides/:path*", destination: "/blog", permanent: true },
      { source: "/compare/spreadsheet", destination: "/how-it-works", permanent: true },
      { source: "/referral-tracking-system", destination: "/how-it-works", permanent: true },
      { source: "/referral-management-software", destination: "/how-it-works", permanent: true },
      { source: "/referral-tracking-software", destination: "/how-it-works", permanent: true },
    ];
  },
  async headers() {
    return [{ source: "/:path*", headers: [
      { key: "Strict-Transport-Security", value: "max-age=31536000" },
      { key: "X-Content-Type-Options", value: "nosniff" },
      { key: "X-Frame-Options", value: "DENY" },
      { key: "Referrer-Policy", value: "same-origin" },
      { key: "Content-Security-Policy", value: `default-src 'self'; script-src 'self' 'unsafe-inline'${developmentScripts} https://www.googletagmanager.com; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob: https:; font-src 'self' data:; connect-src 'self' https://www.googletagmanager.com https://*.google-analytics.com https://*.analytics.google.com https://login.microsoftonline.com https://*.ciamlogin.com https://api.stripe.com; frame-ancestors 'none'; base-uri 'self'; form-action 'self' https://login.microsoftonline.com https://*.ciamlogin.com; object-src 'none'; upgrade-insecure-requests` },
    ] }, { source: "/(staff|admin|r|signup|sign-in)/:path*", headers: [{ key: "X-Robots-Tag", value: "noindex, nofollow" }] },
    // Pages and API responses can hold signed-in data, so only they skip the cache. Hashed build files
    // (/_next/static) keep Next's long-lived cache, and public images are cached for a day.
    { source: "/((?!_next/static|_next/image|photos/|brand-|favicon|share\\.png).*)", headers: [{ key: "Cache-Control", value: "no-store" }] },
    { source: "/:file(brand-logo.png|brand-mark.png|brand-mark-white.png|favicon.ico|share.png)", headers: [{ key: "Cache-Control", value: "public, max-age=86400" }] },
    { source: "/photos/:path*", headers: [{ key: "Cache-Control", value: "public, max-age=86400" }] }];
  },
};
export default config;
