import share from "@/assets/nomaa-compartir.jpg.asset.json";
import logo from "@/assets/nomaa-logo.avif.asset.json";
import { commercialPrices, salesContactUrl } from "@/components/landing/config";

export const siteOrigin = "https://nomaa.app";
export const landingTitle = "Placas NFC y QR para reseñas de Google y negocios en México | NOMAA";
export const landingDescription =
  "Placas físicas NOMAA con NFC y QR para que tus clientes lleguen a tus reseñas de Google, WhatsApp, menú o redes. Atención desde Cancún para negocios en México. Desde $249 MXN.";
export const shareImage = {
  url: `${siteOrigin}${share.url}`,
  width: 1200,
  height: 630,
  alt: "Placas NOMAA reales con NFC y código QR para reseñas de Google",
};

// Structured data only states owner-confirmed facts (prices, origin, contact).
export function landingStructuredData() {
  const organization = {
    "@type": "Organization",
    "@id": `${siteOrigin}/#organization`,
    name: "NOMAA",
    url: `${siteOrigin}/`,
    logo: new URL(logo.url, siteOrigin).href,
    areaServed: { "@type": "Country", name: "México" },
    address: {
      "@type": "PostalAddress",
      addressLocality: "Cancún",
      addressRegion: "Quintana Roo",
      addressCountry: "MX",
    },
    ...(salesContactUrl ? { sameAs: [salesContactUrl] } : {}),
  };
  const offer = (price: number, name: string) => ({
    "@type": "Offer",
    name,
    price: String(price),
    priceCurrency: "MXN",
    url: `${siteOrigin}/#precios`,
    seller: { "@id": `${siteOrigin}/#organization` },
  });
  const product = {
    "@type": "Product",
    name: "Placa NOMAA NFC + QR",
    description:
      "Placa física con NFC y código QR que lleva a tus clientes a reseñas de Google, WhatsApp, menú digital, redes sociales o tu sitio web. Incluye configuración inicial del destino y cambios a través del equipo NOMAA.",
    image: [shareImage.url],
    brand: { "@type": "Brand", name: "NOMAA" },
    offers: [
      offer(
        commercialPrices.founders,
        `Precio fundadores (primeros ${commercialPrices.foundersCustomers} clientes)`,
      ),
      offer(commercialPrices.regular, "Precio regular"),
    ],
  };
  const website = {
    "@type": "WebSite",
    "@id": `${siteOrigin}/#website`,
    url: `${siteOrigin}/`,
    name: "NOMAA",
    inLanguage: "es-MX",
    publisher: { "@id": `${siteOrigin}/#organization` },
  };
  return { "@context": "https://schema.org", "@graph": [organization, website, product] };
}
