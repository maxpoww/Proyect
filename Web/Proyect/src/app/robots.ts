import type { MetadataRoute } from "next";
import { SITE } from "@/lib/constants/site";

/** /robots.txt — allow indexing of the public landing; block the dev
 * sandbox routes (defense-in-depth, they 404 in prod anyway). */
export default function robots(): MetadataRoute.Robots {
  return {
    rules: [{ userAgent: "*", allow: "/", disallow: ["/logo", "/shapes", "/api/"] }],
    sitemap: `${SITE.url}/sitemap.xml`,
    host: SITE.url,
  };
}
