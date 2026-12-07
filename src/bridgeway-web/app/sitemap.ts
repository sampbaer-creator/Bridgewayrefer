import type { MetadataRoute } from "next";
import { publicPaths, siteOrigin } from "../lib/site";
export default function sitemap(): MetadataRoute.Sitemap { const lastModified = new Date(process.env.BUILD_DATE ?? Date.now());
  return publicPaths.map(path => ({ url: siteOrigin + path, lastModified, changeFrequency: path.startsWith("/blog") ? "weekly" : "monthly", priority: path === "/" ? 1 : path === "/pricing" || path.startsWith("/industries") ? 0.9 : 0.6 })); }

