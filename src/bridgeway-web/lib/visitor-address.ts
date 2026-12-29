import { BlockList, isIP } from "node:net";

export const VISITOR_HEADER = "x-bridgeway-visitor";

// https://www.cloudflare.com/ips/ (checked December 29, 2026)
const cloudflareRanges = [
  "173.245.48.0/20", "103.21.244.0/22", "103.22.200.0/22", "103.31.4.0/22", "141.101.64.0/18", "108.162.192.0/18",
  "190.93.240.0/20", "188.114.96.0/20", "197.234.240.0/22", "198.41.128.0/17", "162.158.0.0/15", "104.16.0.0/13",
  "104.24.0.0/14", "172.64.0.0/13", "131.0.72.0/22",
  "2400:cb00::/32", "2606:4700::/32", "2803:f800::/32", "2405:b500::/32", "2405:8100::/32", "2a06:98c0::/29", "2c0f:f248::/32",
];
const cloudflare = new BlockList();
for (const range of cloudflareRanges) {
  const [network, prefix] = range.split("/");
  cloudflare.addSubnet(network, Number(prefix), network.includes(":") ? "ipv6" : "ipv4");
}

/**
 * The visitor's address, for rate limits. Azure adds the address that connected to it as the last X-Forwarded-For
 * entry; anything before that can be made up. CF-Connecting-IP counts only when that connection came from Cloudflare,
 * because the site's Azure address can also be reached directly.
 */
export function visitorAddress(headers: Headers): string | null {
  const connected = headers.get("x-forwarded-for")?.split(",").at(-1)?.trim().replace(/^::ffff:/i, "") ?? "";
  const version = isIP(connected);
  if (!version) return null;
  const visitor = headers.get("cf-connecting-ip")?.trim() ?? "";
  return isIP(visitor) && cloudflare.check(connected, version === 6 ? "ipv6" : "ipv4") ? visitor : connected;
}
