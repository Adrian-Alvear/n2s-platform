import type { MetadataRoute } from "next";
import { SITE } from "@/lib/site";

/** The front face is public; the hub and the API are not for crawlers. */
export default function robots(): MetadataRoute.Robots {
  return {
    rules: { userAgent: "*", allow: "/", disallow: ["/hub", "/api/", "/demo/"] },
    sitemap: `${SITE.url}/sitemap.xml`,
  };
}
