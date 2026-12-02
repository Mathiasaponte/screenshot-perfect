import { describe, expect, it } from "vitest";
import { canAdmin, staffSchema } from "@/lib/admin/permissions";

describe("NOMAA role permissions", () => {
  it("gives Owner all administrative capabilities", () => {
    for (const permission of [
      "operation",
      "ownProfile",
      "manageStaff",
      "criticalSettings",
    ] as const)
      expect(canAdmin("owner", permission)).toBe(true);
  });
  it("allows Operator daily operations and their own profile", () => {
    expect(canAdmin("operator", "operation")).toBe(true);
    expect(canAdmin("operator", "ownProfile")).toBe(true);
  });
  it("denies Operator users, permissions and critical settings", () => {
    expect(canAdmin("operator", "manageStaff")).toBe(false);
    expect(canAdmin("operator", "criticalSettings")).toBe(false);
  });
  it("denies every capability without a recognized internal role", () => {
    for (const role of [undefined, null, "", "client", "admin", "Owner"])
      for (const permission of [
        "operation",
        "ownProfile",
        "manageStaff",
        "criticalSettings",
      ] as const)
        expect(canAdmin(role, permission)).toBe(false);
  });
  const input = {
    email: "operator@example.com",
    full_name: "Operator",
    password: "test-password-only",
    role: "operator",
  };
  it("accepts creating an Operator", () => {
    expect(staffSchema.safeParse(input).success).toBe(true);
  });
  it("rejects creating any additional Owner", () => {
    expect(staffSchema.safeParse({ ...input, role: "owner" }).success).toBe(false);
  });
  it("rejects extra privilege parameters", () => {
    expect(staffSchema.safeParse({ ...input, is_owner: true }).success).toBe(false);
  });
});
