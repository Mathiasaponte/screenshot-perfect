import { describe, expect, it } from "vitest";
import {
  lotDetailsSchema,
  lotStates,
  unitCost,
  inventoryMatches,
  reinstateSchema,
  analyticsFiltersSchema,
} from "@/lib/admin/logistics";
import { canAdmin } from "@/lib/admin/permissions";
import { movementSchema, normalizePhysicalCode } from "@/lib/admin/rules";
const uuid = "11111111-1111-4111-8111-111111111111";
const lot = {
  lot_id: uuid,
  supplier: "Proveedor",
  cost_total: null,
  ordered_on: null,
  production_due_on: null,
  shipped_on: null,
  status: "reservado",
  notes: "",
  documentation: [],
};
const plate = {
  status: "disponible",
  business_id: null,
  received_at: "2026-12-02T00:00:00Z",
  retired_at: null,
  last_movement: "devolucion",
};
describe("Lot and inventory rules", () => {
  it("keeps 000002 as a six-character string", () => {
    expect(normalizePhysicalCode("000002")).toBe("000002");
    expect(normalizePhysicalCode("000002")?.length).toBe(6);
  });
  it("accepts the seven manufacturing stages", () => {
    for (const status of lotStates)
      expect(lotDetailsSchema.safeParse({ ...lot, status }).success).toBe(true);
    expect(lotDetailsSchema.safeParse({ ...lot, status: "pagado" }).success).toBe(false);
  });
  it("derives unit cost from total cost and quantity", () => {
    expect(unitCost(2500, 100)).toBe(25);
    expect(unitCost(null, 100)).toBeNull();
    expect(unitCost(2500, 0)).toBeNull();
  });
  it("does not accept negative lot costs", () => {
    expect(lotDetailsSchema.safeParse({ ...lot, cost_total: -1 }).success).toBe(false);
    expect(lotDetailsSchema.safeParse({ ...lot, cost_total: 0 }).success).toBe(true);
  });
  it("only accepts safe documentation links", () => {
    expect(
      lotDetailsSchema.safeParse({ ...lot, documentation: ["https://example.com/document.pdf"] })
        .success,
    ).toBe(true);
    expect(
      lotDetailsSchema.safeParse({ ...lot, documentation: ["javascript:alert(1)"] }).success,
    ).toBe(false);
  });
  it("distinguishes returned physical stock from unreceived reservations", () => {
    expect(inventoryMatches(plate, "disponible")).toBe(true);
    expect(inventoryMatches(plate, "devuelta")).toBe(true);
    expect(inventoryMatches({ ...plate, received_at: null }, "disponible")).toBe(false);
  });
  it("retired plates are not available or merely deactivated", () => {
    const retired = { ...plate, status: "desactivado", retired_at: "2026-12-02T00:00:00Z" };
    expect(inventoryMatches(retired, "retirada")).toBe(true);
    expect(inventoryMatches(retired, "desactivada")).toBe(false);
    expect(inventoryMatches(retired, "disponible")).toBe(false);
  });
  it("reserves special authorization to Owner", () => {
    expect(canAdmin("owner", "reinstatePlate")).toBe(true);
    expect(canAdmin("operator", "reinstatePlate")).toBe(false);
    expect(canAdmin(null, "reinstatePlate")).toBe(false);
  });
  it("requires explicit authorization and a reason for reentry", () => {
    expect(
      reinstateSchema.safeParse({ device_id: uuid, reason: "Inspección", authorize: true }).success,
    ).toBe(true);
    expect(
      reinstateSchema.safeParse({ device_id: uuid, reason: " ", authorize: true }).success,
    ).toBe(false);
    expect(
      reinstateSchema.safeParse({ device_id: uuid, reason: "Inspección", authorize: false })
        .success,
    ).toBe(false);
  });
  it("requires a reason for ordinary movements", () => {
    const input = {
      device_id: uuid,
      movement: "devolucion",
      business_id: null,
      branch_id: null,
      notes: "",
      retire: false,
    };
    expect(movementSchema.safeParse(input).success).toBe(false);
    expect(movementSchema.safeParse({ ...input, notes: "Cliente devolvió la placa" }).success).toBe(
      true,
    );
  });
  it("accepts inclusive date ranges and rejects inverted ranges", () => {
    expect(
      analyticsFiltersSchema.safeParse({ from: "2026-12-01", to: "2026-12-01", business_id: null })
        .success,
    ).toBe(true);
    expect(analyticsFiltersSchema.safeParse({ from: "2026-12-02", to: "2026-12-01" }).success).toBe(
      false,
    );
  });
});
