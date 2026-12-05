import { createFileRoute } from "@tanstack/react-router";
import { Landing } from "@/components/landing/landing";
import {
  landingDescription as description,
  landingStructuredData,
  landingTitle as title,
  shareImage,
  siteOrigin,
} from "@/lib/seo";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title },
      { name: "description", content: description },
      { property: "og:title", content: title },
      { property: "og:description", content: description },
      { property: "og:type", content: "website" },
      { property: "og:url", content: `${siteOrigin}/` },
      { property: "og:locale", content: "es_MX" },
      { property: "og:site_name", content: "NOMAA" },
      { property: "og:image", content: shareImage.url },
      { property: "og:image:width", content: String(shareImage.width) },
      { property: "og:image:height", content: String(shareImage.height) },
      { property: "og:image:alt", content: shareImage.alt },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "twitter:title", content: title },
      { name: "twitter:description", content: description },
      { name: "twitter:image", content: shareImage.url },
      { name: "twitter:image:alt", content: shareImage.alt },
    ],
    links: [{ rel: "canonical", href: `${siteOrigin}/` }],
    scripts: [{ type: "application/ld+json", children: JSON.stringify(landingStructuredData()) }],
  }),
  component: Landing,
});
