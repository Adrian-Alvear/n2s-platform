import type { MetadataRoute } from "next";
import { SITE } from "@/lib/site";
import { publicWork } from "@/lib/content";
import { WORK } from "@/lib/work-data";

/** Public routes only. The hub and the dev-only demos are never listed. */
export default function sitemap(): MetadataRoute.Sitemap {
  const pages = ["/", "/work", "/studio", "/about", "/contact"];
  return [
    ...pages.map((path) => ({ url: `${SITE.url}${path === "/" ? "" : path}` })),
    ...publicWork(WORK).map((w) => ({ url: `${SITE.url}/work/${w.slug}` })),
  ];
}
