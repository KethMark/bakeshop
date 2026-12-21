import type { MetadataRoute } from "next";

import { SITE_URL } from "@/lib/api-urls";

// Search engines skip the staff pages and the pages that only work signed in
export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      disallow: ["/admin", "/rider", "/checkout", "/orders", "/login"],
    },
    sitemap: `${SITE_URL}/sitemap.xml`,
  };
}
