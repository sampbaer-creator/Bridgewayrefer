import { NextResponse, type NextRequest } from "next/server";
import { apiOrigin } from "./lib/api-origin";
import { VISITOR_HEADER, visitorAddress } from "./lib/visitor-address";
import { getLocalPreviewResponse, handleLocalPreviewWrite, type LocalPreviewRole } from "./lib/local-preview";

const LOCAL_PREVIEW_COOKIE = "bridgeway_local_preview";
const LOOPBACK_HOSTS = new Set(["localhost", "127.0.0.1", "::1", "[::1]"]);

function isLocalDevelopmentRequest(request: NextRequest) {
  return process.env.NODE_ENV === "development" && LOOPBACK_HOSTS.has(request.nextUrl.hostname);
}

export async function proxy(request: NextRequest) {
  const pathname = request.nextUrl.pathname;
  const isDashboardPage = pathname === "/staff" || pathname === "/admin";
  if (isDashboardPage) {
    const requestedRole = request.nextUrl.searchParams.get("local-preview");
    const allowedRole: LocalPreviewRole | null =
      (pathname === "/staff" && requestedRole === "staff") || (pathname === "/admin" && requestedRole === "admin")
        ? requestedRole
        : null;
    const currentRole = request.cookies.get(LOCAL_PREVIEW_COOKIE)?.value;
    const requestHeaders = new Headers(request.headers);
    requestHeaders.delete("x-bridgeway-local-preview");
    const next = () => NextResponse.next({ request: { headers: requestHeaders } });
    if (!isLocalDevelopmentRequest(request)) return next();
    const cookieOptions = {
      httpOnly: true,
      sameSite: "strict" as const,
      secure: request.nextUrl.protocol === "https:",
      path: "/",
    };
    if (allowedRole && currentRole !== allowedRole) {
      const response = NextResponse.redirect(request.nextUrl);
      response.cookies.set(LOCAL_PREVIEW_COOKIE, allowedRole, { ...cookieOptions, maxAge: 1800 });
      return response;
    }
    if (allowedRole && currentRole === allowedRole) {
      requestHeaders.set("x-bridgeway-local-preview", allowedRole);
      return next();
    }
    if (!allowedRole && currentRole) {
      const response = NextResponse.redirect(new URL(pathname, request.url));
      response.cookies.set(LOCAL_PREVIEW_COOKIE, "", { ...cookieOptions, maxAge: 0 });
      return response;
    }
    return next();
  }

  const previewRole = request.cookies.get(LOCAL_PREVIEW_COOKIE)?.value;
  if (isLocalDevelopmentRequest(request) && (previewRole === "staff" || previewRole === "admin")) {
    if (pathname.startsWith("/api/")) {
      if (request.method !== "GET") {
        const body = await request.json().catch(() => ({})) as Record<string, unknown>;
        const written = handleLocalPreviewWrite(previewRole, request.method, pathname, body && typeof body === "object" ? body : {});
        if (written) return NextResponse.json(written.body, { status: written.status, headers: { "Cache-Control": "no-store" } });
        return NextResponse.json(
          { error: "Local preview is read-only. This request was not sent to the API." },
          { status: 403, headers: { "Cache-Control": "no-store" } },
        );
      }
      const data = getLocalPreviewResponse(previewRole, pathname);
      if (data !== undefined) return NextResponse.json(data, { headers: { "Cache-Control": "no-store" } });
      return NextResponse.json(
        { error: "No local preview fixture exists for this endpoint." },
        { status: 404, headers: { "Cache-Control": "no-store" } },
      );
    }
  }

  if (pathname === "/staff/login" && !request.nextUrl.search) {
    return NextResponse.redirect(new URL("/sign-in", request.url));
  }

  const upstream = new URL(apiOrigin());
  upstream.pathname = pathname;
  upstream.search = request.nextUrl.search;
  // The API trusts this header, so always replace whatever the browser sent.
  const headers = new Headers(request.headers), visitor = visitorAddress(request.headers);
  headers.delete(VISITOR_HEADER);
  if (visitor) headers.set(VISITOR_HEADER, visitor);
  return NextResponse.rewrite(upstream, { request: { headers } });
}

export const config = {
  matcher: ["/api/:path*", "/health/:path*", "/staff", "/admin", "/staff/login", "/admin/login", "/signin-oidc", "/signin-google"],
};
