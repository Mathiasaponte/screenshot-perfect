import { describe, expect, it } from "vitest";
import { clientAddress, redirectErrorPage, redirectRateLimit } from "@/lib/admin/redirect-engine";

describe("public link abuse protection", () => {
  it("allows 30 openings per minute per visitor", () => {
    expect(redirectRateLimit).toEqual({ limit: 30, windowSeconds: 60 });
  });
  it("uses the first forwarded address", () => {
    expect(clientAddress(new Headers({ "x-forwarded-for": " 1.2.3.4, 10.0.0.1" }))).toBe("1.2.3.4");
    expect(clientAddress(new Headers())).toBeNull();
  });
  it("answers blocked visitors with 429", () => {
    expect(redirectErrorPage("rate_limited").status).toBe(429);
  });
});
