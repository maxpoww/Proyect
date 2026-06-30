import type { MetadataRoute } from "next";
import { SITE } from "@/lib/constants/site";

/** /sitemap.xml — Phase 0 has a single public URL. Extend the list as
 * marketing routes ship under `src/app/(marketing)/`. */
export default function sitemap(): MetadataRoute.Sitemap {
  return [
    {
      url: SITE.url,
      lastModified: new Date(),
      changeFrequency: "weekly",
      priority: 1,
    },
  ];
}
