import { describe, expect, it } from "vitest";
import { requestSchema } from "@/lib/admin/operations";
import { businessSchema, destinationSchema, devicePermanentUrl } from "@/lib/admin/rules";

const id = "11111111-1111-4111-8111-111111111111";
describe("NOMAA operating model", () => {
  it("keeps physical URL identical across returned and reassigned business records", () => {
    const plate = { physical_code: "000002", public_code: "a".repeat(32) };
    expect(devicePermanentUrl({ ...plate }, "https://go.nomaa.app")).toBe(
      "https://go.nomaa.app/000002",
    );
    expect(
      devicePermanentUrl(
        { ...plate, ...{ business_id: id, status: "disponible" } },
        "https://go.nomaa.app",
      ),
    ).toBe("https://go.nomaa.app/000002");
  });
  it("stores each of the four requested channels", () => {
    for (const channel of ["whatsapp", "llamada", "presencial", "otro"]) {
      expect(
        requestSchema.parse({ device_id: id, requested_url: "example.com", channel }).channel,
      ).toBe(channel);
    }
    expect(
      requestSchema.safeParse({
        device_id: id,
        requested_url: "example.com",
        channel: "public_portal",
      }).success,
    ).toBe(false);
  });
  it("retains known requester and notes without requiring a client account", () => {
    const request = requestSchema.parse({
      device_id: id,
      requested_url: "example.com",
      requested_by: "Ana",
      channel: "whatsapp",
      notes: "Menú actualizado",
    });
    expect(request).toMatchObject({
      requested_url: "https://example.com",
      requested_by: "Ana",
      channel: "whatsapp",
      notes: "Menú actualizado",
    });
    expect(requestSchema.parse({ device_id: id, requested_url: "example.com" }).requested_by).toBe(
      "",
    );
    expect(requestSchema.safeParse({ ...request, client_user_id: id }).success).toBe(false);
  });
  it("rejects unsafe requested URLs", () => {
    for (const url of ["javascript:alert(1)", "https://user:password@example.com", ""]) {
      expect(requestSchema.safeParse({ device_id: id, requested_url: url }).success).toBe(false);
    }
  });
  it("carries request identity and context into a destination mutation", () => {
    expect(
      destinationSchema.parse({
        device_id: id,
        destination_url: "https://example.com/new",
        destination_type: "menú",
        is_active: true,
        request_id: id,
        requested_by: "Ana",
        channel: "presencial",
        notes: "Cambio autorizado",
      }),
    ).toMatchObject({
      request_id: id,
      requested_by: "Ana",
      channel: "presencial",
      notes: "Cambio autorizado",
    });
  });
  it("saves establishment notes while remaining compatible with earlier forms", () => {
    const business = {
      name: "Comercio",
      category: "",
      contact_name: "",
      phone: "",
      email: "",
      status: "activo",
    };
    expect(businessSchema.parse({ ...business, notes: "Contacto por la mañana" }).notes).toBe(
      "Contacto por la mañana",
    );
    expect(businessSchema.parse(business).notes).toBe("");
  });
});
