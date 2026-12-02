import { z } from "zod";

export type InternalRole = "owner" | "operator";
export type AdminPermission =
  "operation" | "ownProfile" | "manageStaff" | "criticalSettings" | "reinstatePlate";

export function canAdmin(role: string | null | undefined, permission: AdminPermission): boolean {
  if (role !== "owner" && role !== "operator") return false;
  return role === "owner" || permission === "operation" || permission === "ownProfile";
}

// Reject privileged roles and extra input rather than silently discarding them.
export const staffSchema = z.strictObject({
  email: z.email(),
  full_name: z.string().trim().min(1).max(150),
  password: z.string().min(12).max(128),
  role: z.literal("operator"),
});
