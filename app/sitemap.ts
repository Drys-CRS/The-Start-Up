import { MetadataRoute } from "next";
import { SITE_URL as siteUrl } from "@/lib/site";
import { VERTICALS } from "@/lib/verticals";

// Stable dates — only update when content materially changes (avoids
// triggering unnecessary recrawl on every deployment).
export default function sitemap(): MetadataRoute.Sitemap {
  return [
    {
      url: siteUrl,
      lastModified: "2026-11-30",
      changeFrequency: "weekly",
      priority: 1,
    },
    {
      url: `${siteUrl}/calculator`,
      lastModified: "2026-06-29",
      changeFrequency: "monthly",
      priority: 0.9,
    },
    {
      url: `${siteUrl}/readiness-review`,
      lastModified: "2026-11-30",
      changeFrequency: "monthly",
      priority: 0.9,
    },
    {
      url: `${siteUrl}/managed-systems`,
      lastModified: "2026-11-30",
      changeFrequency: "monthly",
      priority: 0.9,
    },
    ...VERTICALS.map(v => ({
      url: `${siteUrl}/for/${v.slug}`,
      lastModified: "2026-11-30",
      changeFrequency: "monthly" as const,
      priority: 0.8,
    })),
    {
      url: `${siteUrl}/crm-demo`,
      lastModified: "2026-06-29",
      changeFrequency: "monthly",
      priority: 0.8,
    },
    {
      url: `${siteUrl}/case-study/am-portal`,
      lastModified: "2026-10-10",
      changeFrequency: "monthly",
      priority: 0.8,
    },
    {
      url: `${siteUrl}/privacy`,
      lastModified: "2026-11-30",
      changeFrequency: "yearly",
      priority: 0.3,
    },
    {
      url: `${siteUrl}/terms`,
      lastModified: "2026-11-30",
      changeFrequency: "yearly",
      priority: 0.3,
    },
    {
      url: `${siteUrl}/refund-policy`,
      lastModified: "2026-11-30",
      changeFrequency: "yearly",
      priority: 0.3,
    },
  ];
}
