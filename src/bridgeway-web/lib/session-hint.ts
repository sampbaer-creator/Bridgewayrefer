import { cookies } from "next/headers";

/** The API's staff and admin session cookie (see BridgeWay.Api Program.cs). */
const SESSION_COOKIE = "BridgeWay.Staff";

/**
 * Optimistic check only: no cookie means the visitor is certainly signed out,
 * so the page can open on sign-in without waiting for a session check. A cookie
 * that is present may still be expired; the client check settles that.
 */
export async function certainlySignedOut() {
  const jar = await cookies();
  return !jar.getAll().some(cookie => cookie.name === SESSION_COOKIE || cookie.name.startsWith(`${SESSION_COOKIE}C`));
}
