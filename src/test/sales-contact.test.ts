import { describe, expect, it } from "vitest";
import { salesContactUrl } from "@/components/landing/config";

describe("Commercial contact", () => {
  it("uses the owner-confirmed Mexican WhatsApp number", () => {
    expect(salesContactUrl).toBe("https://wa.me/525554358319");
  });
});