import { describe, expect, it } from "vitest";
import {
  salesContactUrl,
  commercialPrices,
  commercialContactUrl,
} from "@/components/landing/config";

describe("Commercial contact", () => {
  it("uses the owner-confirmed Mexican WhatsApp number", () => {
    expect(salesContactUrl).toBe("https://wa.me/525554358319");
  });
  it("charges founders 249 MXN per plate", () => expect(commercialPrices.founders).toBe(249));
  it("charges later customers 299 MXN per plate", () => expect(commercialPrices.regular).toBe(299));
  it("limits founder eligibility to the first ten customers", () =>
    expect(commercialPrices.foundersCustomers).toBe(10));
  it("preserves the confirmed contact for every inquiry context", () => {
    for (const context of ["information", "purchase", "founders", "how", "change"] as const) {
      const url = new URL(commercialContactUrl(context) ?? "");
      expect(url.origin + url.pathname).toBe("https://wa.me/525554358319");
      expect(url.searchParams.get("text")?.length).toBeGreaterThan(10);
    }
  });
});
