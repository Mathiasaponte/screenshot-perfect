import { createFileRoute } from "@tanstack/react-router";
import { Landing } from "@/components/landing/landing";

const title = "NOMAA — Tecnología NFC + QR para negocios";
const description =
  "Placas inteligentes con NFC y QR que conectan negocios con experiencias digitales mediante una plataforma propia de redirecciones dinámicas.";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title },
      { name: "description", content: description },
      { property: "og:title", content: title },
      { property: "og:description", content: description },
      { property: "og:type", content: "website" },
      { property: "og:url", content: "https://nomaa.app/" },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "twitter:title", content: title },
      { name: "twitter:description", content: description },
    ],
    links: [{ rel: "canonical", href: "https://nomaa.app/" }],
  }),
  component: Landing,
});
