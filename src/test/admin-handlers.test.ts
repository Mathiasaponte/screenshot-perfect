import { beforeEach, describe, expect, it, vi } from "vitest";

// Exercise actual handlers and validators while replacing only the transport and database.
const harness = vi.hoisted(() => ({
  session: true,
  role: "operator" as string | null,
  roleError: false,
  rpc: vi.fn(),
  from: vi.fn(),
  createUser: vi.fn(),
  deleteUser: vi.fn(),
}));

vi.mock("@/integrations/supabase/auth-middleware", () => ({ requireSupabaseAuth: "auth" }));
vi.mock("@tanstack/react-start", () => ({
  createServerFn: () => {
    let validator: { parse: (data: unknown) => unknown } | undefined;
    let protectedEndpoint = false;
    const builder = {
      middleware: (items: unknown[]) => {
        protectedEndpoint = items.includes("auth");
        return builder;
      },
      inputValidator: (schema: { parse: (data: unknown) => unknown }) => {
        validator = schema;
        return builder;
      },
      handler:
        (handler: (input: unknown) => Promise<unknown>) => async (options?: { data?: unknown }) => {
          if (protectedEndpoint && !harness.session) throw new Error("Unauthorized");
          const data = validator ? validator.parse(options?.data) : options?.data;
          return handler({
            data,
            context: {
              userId: "11111111-1111-4111-8111-111111111111",
              supabase: { rpc: harness.rpc, from: harness.from },
            },
          });
        },
    };
    return builder;
  },
}));
vi.mock("@/integrations/supabase/client.server", () => ({
  supabaseAdmin: {
    auth: { admin: { createUser: harness.createUser, deleteUser: harness.deleteUser } },
  },
}));

import {
  createStaff,
  getDeviceActivity,
  getWorkspace,
  importPlateCodes,
  markPlateReceived,
  recordMovement,
  reservePlateLot,
  saveProfile,
  saveRecord,
  createChangeRequest,
  cancelChangeRequest,
  getPlateTrace,
  getAnalyticsReport,
  getInventoryHistory,
  saveLotDetails,
  reinstatePlate,
} from "@/lib/admin/admin.functions";

const uuid = "11111111-1111-4111-8111-111111111111";
const staff = {
  email: "operator@example.com",
  full_name: "Operator",
  password: "test-password-only",
  role: "operator" as const,
};
class QueryMock {
  select = vi.fn(() => this);
  eq = vi.fn(() => this);
  order = vi.fn(() => this);
  range = vi.fn(() => this);
  limit = vi.fn(() => this);
  insert = vi.fn(() => this);
  update = vi.fn(() => this);
  single = vi.fn(async () => ({ data: { id: uuid }, error: null }));
  then(resolve: (value: { data: never[]; error: null }) => unknown) {
    return Promise.resolve({ data: [], error: null }).then(resolve);
  }
}
const queries = new Map<string, QueryMock>();
const endpoints = [
  ["getWorkspace", () => getWorkspace({ data: { days: 30 } })],
  [
    "saveRecord",
    () =>
      saveRecord({
        data: {
          table: "businesses",
          values: {
            name: "Test",
            category: "",
            contact_name: "",
            phone: "",
            email: "",
            status: "activo",
          },
        },
      }),
  ],
  [
    "saveProfile",
    () => saveProfile({ data: { full_name: "Test", preferences: { digest: false } } }),
  ],
  ["createStaff", () => createStaff({ data: staff })],
  [
    "recordMovement",
    () =>
      recordMovement({
        data: {
          device_id: uuid,
          movement: "salida",
          business_id: null,
          branch_id: null,
          notes: "Motivo de prueba",
          retire: false,
        },
      }),
  ],
  ["reservePlateLot", () => reservePlateLot({ data: { start_code: "9999900", quantity: 1 } })],
  [
    "importPlateCodes",
    () => importPlateCodes({ data: { codes: ["9999900"], lot_id: null, received: true } }),
  ],
  ["markPlateReceived", () => markPlateReceived({ data: { device_id: uuid } })],
  ["getDeviceActivity", () => getDeviceActivity()],
  [
    "createChangeRequest",
    () =>
      createChangeRequest({
        data: {
          device_id: uuid,
          requested_url: "https://example.com/request",
          channel: "whatsapp",
          requested_by: "Ana",
          notes: "Cambio solicitado",
        },
      }),
  ],
  ["cancelChangeRequest", () => cancelChangeRequest({ data: { request_id: uuid } })],
  ["getPlateTrace", () => getPlateTrace({ data: { device_id: uuid, page: 0 } })],
  ["getInventoryHistory", () => getInventoryHistory({ data: { page: 0, device_id: null } })],
  [
    "getAnalyticsReport",
    () => getAnalyticsReport({ data: { from: "2026-12-01", to: "2026-12-02", business_id: null } }),
  ],
  [
    "saveLotDetails",
    () =>
      saveLotDetails({
        data: {
          lot_id: uuid,
          supplier: "Proveedor",
          cost_total: null,
          ordered_on: null,
          production_due_on: null,
          shipped_on: null,
          status: "reservado",
          notes: "",
          documentation: [],
        },
      }),
  ],
  [
    "reinstatePlate",
    () =>
      reinstatePlate({
        data: { device_id: uuid, reason: "Inspección autorizada", authorize: true },
      }),
  ],
] as const;

beforeEach(() => {
  vi.clearAllMocks();
  harness.session = true;
  harness.role = "operator";
  harness.roleError = false;
  queries.clear();
  harness.from.mockImplementation((table: string) => {
    const query = new QueryMock();
    queries.set(table, query);
    return query;
  });
  harness.rpc.mockImplementation(async (name: string) => {
    if (name === "is_internal")
      return {
        data: ["operator", "owner"].includes(harness.role ?? ""),
        error: harness.roleError ? { message: "role lookup failed" } : null,
      };
    if (name === "is_owner") return { data: harness.role === "owner", error: null };
    if (name === "device_activity") return { data: { latest: null, devices: [] }, error: null };
    if (name === "analytics_report")
      return {
        data: {
          total: 0,
          period: 0,
          latest: null,
          no_activity: 0,
          daily: [],
          weekly: [],
          monthly: [],
          by_device: [],
          by_business: [],
          by_branch: [],
          by_lot: [],
        },
        error: null,
      };
    if (name === "dashboard_summary")
      return {
        data: {
          businesses: 0,
          branches: 0,
          devices: 0,
          active: 0,
          available: 0,
          maintenance: 0,
          inactive: 0,
          retired: 0,
          pending: 0,
          no_activity: 0,
          redirects: 0,
          period_redirects: 0,
          week_redirects: 0,
          month_redirects: 0,
          daily: [],
          by_device: [],
          by_business: [],
          by_branch: [],
          by_lot: [],
        },
        error: null,
      };
    if (name === "import_plates") return { data: { count: 1, codes: ["9999900"] }, error: null };
    return { data: uuid, error: null };
  });
  harness.createUser.mockResolvedValue({ data: { user: { id: uuid } }, error: null });
  harness.deleteUser.mockResolvedValue({ error: null });
});

describe("All administrative server endpoints", () => {
  for (const [name, call] of endpoints) {
    it(`${name} rejects a missing session`, async () => {
      harness.session = false;
      await expect(call()).rejects.toThrow("Unauthorized");
      expect(harness.rpc).not.toHaveBeenCalled();
      expect(harness.from).not.toHaveBeenCalled();
      expect(harness.createUser).not.toHaveBeenCalled();
    });
    it(`${name} rejects a session without an internal role before data access`, async () => {
      harness.role = null;
      await expect(call()).rejects.toThrow("permisos internos");
      expect(harness.rpc.mock.calls.map((args) => args[0])).toEqual(["is_internal"]);
      expect(harness.from).not.toHaveBeenCalled();
      expect(harness.createUser).not.toHaveBeenCalled();
    });
    it(`${name} fails closed when role verification fails`, async () => {
      harness.roleError = true;
      await expect(call()).rejects.toThrow("permisos internos");
      expect(harness.rpc).toHaveBeenCalledTimes(1);
      expect(harness.from).not.toHaveBeenCalled();
    });
  }
});

describe("Role-specific handler access", () => {
  it("sends destination changes and request context to the atomic database function", async () => {
    await saveRecord({
      data: {
        table: "destinations",
        values: {
          device_id: uuid,
          destination_url: "https://example.com/new",
          destination_type: "menú",
          is_active: true,
          request_id: uuid,
          requested_by: "Ana",
          channel: "whatsapp",
          notes: "Cambio solicitado",
        },
      },
    });
    expect(harness.rpc).toHaveBeenLastCalledWith("change_plate_destination", {
      _device_id: uuid,
      _url: "https://example.com/new",
      _type: "menú",
      _is_active: true,
      _request_id: uuid,
      _requested_by: "Ana",
      _channel: "whatsapp",
      _notes: "Cambio solicitado",
    });
    expect(harness.from).not.toHaveBeenCalled();
  });
  it("paginates all assignment and destination history by the selected plate", async () => {
    await getPlateTrace({ data: { device_id: uuid, page: 2 } });
    expect(queries.get("device_assignments")?.eq).toHaveBeenCalledWith("device_id", uuid);
    expect(queries.get("device_assignments")?.range).toHaveBeenCalledWith(100, 149);
    expect(queries.get("destination_history")?.eq).toHaveBeenCalledWith("device_id", uuid);
    expect(queries.get("destination_history")?.range).toHaveBeenCalledWith(100, 149);
  });
  it("limits Operator workspace profiles and roles to the caller", async () => {
    await getWorkspace({ data: { days: 30 } });
    expect(queries.get("profiles")?.eq).toHaveBeenCalledWith("id", uuid);
    expect(queries.get("user_roles")?.eq).toHaveBeenCalledWith("user_id", uuid);
  });
  it("allows Owner to query the internal team", async () => {
    harness.role = "owner";
    await getWorkspace({ data: { days: 30 } });
    const profiles = queries.get("profiles");
    const roles = queries.get("user_roles");
    expect(profiles).toBeDefined();
    expect(roles).toBeDefined();
    expect(profiles?.eq).not.toHaveBeenCalled();
    expect(roles?.eq).not.toHaveBeenCalled();
  });
  for (const [name, call] of endpoints.filter(
    ([name]) => name !== "createStaff" && name !== "reinstatePlate",
  )) {
    for (const role of ["owner", "operator"]) {
      it(`${role} can use daily endpoint ${name}`, async () => {
        harness.role = role;
        await expect(call()).resolves.toBeDefined();
        expect(harness.rpc).toHaveBeenCalledWith("is_internal");
      });
    }
  }
  it("allows Owner and Operator to read device activity after authorization", async () => {
    for (const role of ["owner", "operator"]) {
      harness.role = role;
      await expect(getDeviceActivity()).resolves.toEqual({ last: {}, counts: {}, latest: null });
    }
    expect(harness.rpc.mock.calls.map((args) => args[0])).toEqual([
      "is_internal",
      "device_activity",
      "is_internal",
      "device_activity",
    ]);
  });
  it("denies Operator account creation before privileged access", async () => {
    await expect(createStaff({ data: staff })).rejects.toThrow("Solo el owner");
    expect(harness.createUser).not.toHaveBeenCalled();
  });
  it("denies Operator special reentry before any movement", async () => {
    await expect(
      reinstatePlate({ data: { device_id: uuid, reason: "Inspección", authorize: true } }),
    ).rejects.toThrow("Solo el Owner");
    expect(harness.rpc.mock.calls.map((a) => a[0])).toEqual(["is_internal", "is_owner"]);
  });
  it("sends Owner authorization and reason to the same inventory RPC", async () => {
    harness.role = "owner";
    await reinstatePlate({
      data: { device_id: uuid, reason: "Inspección autorizada", authorize: true },
    });
    expect(harness.rpc).toHaveBeenLastCalledWith("record_inventory_movement", {
      _device_id: uuid,
      _movement: "entrada",
      _notes: "Inspección autorizada",
      _retire: false,
    });
  });
  it("paginates and filters complete movement history", async () => {
    await getInventoryHistory({ data: { page: 3, device_id: uuid } });
    expect(queries.get("inventory_movements")?.range).toHaveBeenCalledWith(150, 199);
    expect(queries.get("inventory_movements")?.eq).toHaveBeenCalledWith("device_id", uuid);
  });
  it("forwards analytics dates and historical establishment filter", async () => {
    await getAnalyticsReport({ data: { from: "2026-11-01", to: "2026-12-02", business_id: uuid } });
    expect(harness.rpc).toHaveBeenLastCalledWith("analytics_report", {
      _from: "2026-11-01",
      _to: "2026-12-02",
      _business_id: uuid,
    });
  });
  it("omits unknown lot fields rather than inventing a cost or date", async () => {
    await saveLotDetails({
      data: {
        lot_id: uuid,
        supplier: "Proveedor",
        cost_total: null,
        ordered_on: null,
        production_due_on: null,
        shipped_on: null,
        status: "reservado",
        notes: "",
        documentation: [],
      },
    });
    expect(harness.rpc).toHaveBeenLastCalledWith("save_lot_details", {
      _lot_id: uuid,
      _supplier: "Proveedor",
      _status: "reservado",
      _notes: "",
      _documentation: [],
    });
  });
  it("rejects Owner creation even when the caller is Owner", async () => {
    harness.role = "owner";
    await expect(
      createStaff({ data: { ...staff, role: "owner" } as unknown as typeof staff }),
    ).rejects.toThrow();
    expect(harness.createUser).not.toHaveBeenCalled();
  });
  it("provisions Operator through the caller-scoped audited RPC", async () => {
    harness.role = "owner";
    await expect(createStaff({ data: staff })).resolves.toEqual({ id: uuid });
    expect(harness.rpc).toHaveBeenLastCalledWith("provision_operator", { _user_id: uuid });
    expect(harness.from).not.toHaveBeenCalled();
  });
  it("cleans up the new account if role assignment fails", async () => {
    harness.role = "owner";
    harness.rpc
      .mockResolvedValueOnce({ data: true, error: null })
      .mockResolvedValueOnce({ data: true, error: null })
      .mockResolvedValueOnce({ data: null, error: { message: "audit write failed" } });
    await expect(createStaff({ data: staff })).rejects.toThrow("asignar los permisos");
    expect(harness.deleteUser).toHaveBeenCalledWith(uuid);
  });
  it("does not provision a role when account creation fails", async () => {
    harness.role = "owner";
    harness.createUser.mockResolvedValueOnce({
      data: { user: null },
      error: { message: "Account creation failed" },
    });
    await expect(createStaff({ data: staff })).rejects.toThrow("Account creation failed");
    expect(harness.rpc).toHaveBeenCalledTimes(2);
    expect(harness.deleteUser).not.toHaveBeenCalled();
  });
  it("requires a returned role identifier before reporting successful creation", async () => {
    harness.role = "owner";
    harness.rpc
      .mockResolvedValueOnce({ data: true, error: null })
      .mockResolvedValueOnce({ data: true, error: null })
      .mockResolvedValueOnce({ data: null, error: null });
    await expect(createStaff({ data: staff })).rejects.toThrow("asignar los permisos");
    expect(harness.deleteUser).toHaveBeenCalledWith(uuid);
  });
  it("reports a cleanup failure instead of claiming successful account creation", async () => {
    harness.role = "owner";
    harness.rpc
      .mockResolvedValueOnce({ data: true, error: null })
      .mockResolvedValueOnce({ data: true, error: null })
      .mockResolvedValueOnce({ data: null, error: { message: "Role assignment failed" } });
    harness.deleteUser.mockResolvedValueOnce({ error: { message: "Cleanup failed" } });
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    try {
      await expect(createStaff({ data: staff })).rejects.toThrow("no se pudo retirar la cuenta");
      expect(log).toHaveBeenCalledTimes(1);
    } finally {
      log.mockRestore();
    }
  });
});
