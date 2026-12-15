import type { NextConfig } from "next";
const developmentScripts = process.env.NODE_ENV === "development" ? " 'unsafe-eval'" : "";
const contentSecurityPolicy = (frameAncestors: string) => `default-src 'self'; script-src 'self' 'unsafe-inline'${developmentScripts} https://www.googletagmanager.com; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob: https:; font-src 'self' data:; connect-src 'self' https://www.googletagmanager.com https://*.google-analytics.com https://*.analytics.google.com https://login.microsoftonline.com https://*.ciamlogin.com https://api.stripe.com; frame-ancestors ${frameAncestors}; base-uri 'self'; form-action 'self' https://login.microsoftonline.com https://*.ciamlogin.com; object-src 'none'; upgrade-insecure-requests`;
const config: NextConfig = {
  output: "standalone",
  devIndicators: false,
  async redirects() {
    return [
      { source: "/faq", destination: "/#faqs", statusCode: 301 },
      { source: "/compare/spreadsheet", destination: "/blog/referral-tracking-spreadsheet", statusCode: 301 },
      { source: "/guides/nfc-referral-cards", destination: "/blog/nfc-referral-cards", permanent: true },
      { source: "/guides/:path*", destination: "/blog", permanent: true },
      { source: "/tools/:path*", destination: "/blog", permanent: true },
      // Keyword URLs consolidate onto one real landing page instead of redirecting away from search intent.
      { source: "/industries/dental", destination: "/industries/healthcare", permanent: true },
      { source: "/referral-tracking-system", destination: "/referral-tracking-software", permanent: true },
      { source: "/referral-management-software", destination: "/referral-tracking-software", permanent: true },
      // Common guessed URLs.
      { source: "/login", destination: "/sign-in", permanent: true },
      { source: "/signin", destination: "/sign-in", permanent: true },
      { source: "/demo", destination: "/contact#walkthrough", permanent: false },
      { source: "/get-started", destination: "/signup", permanent: false },
    ];
  },
  async headers() {
    return [{ source: "/:path*", headers: [
      { key: "Strict-Transport-Security", value: "max-age=31536000; includeSubDomains" },
      { key: "X-Content-Type-Options", value: "nosniff" },
      { key: "X-Frame-Options", value: "DENY" },
      { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
      { key: "Content-Security-Policy", value: contentSecurityPolicy("'none'") },
    ] },
    // The sample dashboard (synthetic data, no session) is shown in a frame on the How it works pages, on this site only.
    { source: "/preview/dashboard", headers: [
      { key: "X-Frame-Options", value: "SAMEORIGIN" },
      { key: "Content-Security-Policy", value: contentSecurityPolicy("'self'") },
    ] }, { source: "/(staff|admin|r|signup|sign-in|preview)/:path*", headers: [{ key: "X-Robots-Tag", value: "noindex, nofollow" }] },
    // Pages and API responses skip the cache. Pages can hold signed-in data, and a cached page from an older
    // deploy points at build files that no longer exist, which made mobile menu taps do nothing after a release.
    // Hashed build files (/_next/static) keep Next's long-lived cache. Public images are cached for 7–30 days and
    // revalidated in the background (rename a photo file when replacing it so visitors get the new one).
    { source: "/((?!_next/static|_next/image|photos/|brand-|favicon|share\\.png).*)", headers: [{ key: "Cache-Control", value: "no-store" }] },
    { source: "/:file(brand-logo.png|brand-mark.png|brand-mark-white.png|favicon.ico|share.png)", headers: [{ key: "Cache-Control", value: "public, max-age=604800, stale-while-revalidate=2592000" }] },
    { source: "/photos/:path*", headers: [{ key: "Cache-Control", value: "public, max-age=2592000, stale-while-revalidate=31536000" }] }];
  },
};
export default config;
