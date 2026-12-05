import { describe, expect, it } from "vitest";
import { landingStructuredData, shareImage } from "@/lib/seo";

describe("landing structured data", () => {
  const graph = landingStructuredData()["@graph"] as Array<Record<string, any>>;
  const product = graph.find((n) => n["@type"] === "Product")!;

  it("publishes the confirmed founder and regular prices in MXN", () => {
    expect(product['offers'].map((o: any) => [o.price, o.priceCurrency])).toEqual([
      ["249", "MXN"],
      ["299", "MXN"],
    ]);
  });

  it("uses an absolute share image on the public domain", () => {
    expect(shareImage.url.startsWith("https://nomaa.app/")).toBe(true);
  });
});
