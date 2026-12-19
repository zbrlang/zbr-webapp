import type { MetadataRoute } from "next";

// Crawling stays allowed so Google can read the noindex tag; indexing is blocked in layout.tsx.
export default function robots(): MetadataRoute.Robots {
  return { rules: { userAgent: "*", allow: "/", disallow: "/api/" } };
}
