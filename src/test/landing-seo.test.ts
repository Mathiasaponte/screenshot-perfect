import { describe, expect, it } from "vitest";
import { landingStructuredData, shareImage } from "@/lib/seo";

describe("landing structured data", () => {
  it("publishes the confirmed founder and regular prices in MXN", () => {
    const product = landingStructuredData()["@graph"].find((node) => "offers" in node);
    if (!product || !("offers" in product)) throw new Error("Product offers are missing");
    expect(product.offers.map((offer) => [offer.price, offer.priceCurrency])).toEqual([
      ["249", "MXN"],
      ["299", "MXN"],
    ]);
  });

  it("uses an absolute share image on the public domain", () => {
    const imageUrl = new URL(shareImage.url);
    expect(imageUrl.origin).toBe("https://nomaa.app");
    expect(imageUrl.pathname).toMatch(/\/nomaa-compartir\.jpg$/);
  });
});
