import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import {
  activitySchema,
  mutationSchema,
  summarySchema,
  movementSchema,
  normalizePhysicalCode,
} from "./rules";
import { z } from "zod";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";
import { staffSchema } from "./permissions";
import { requestSchema, traceSchema } from "./operations";
import {
  analyticsFiltersSchema,
  analyticsReportSchema,
  inventoryHistorySchema,
  lotDetailsSchema,
  reinstateSchema,
} from "./logistics";

async function assertInternal(supabase: SupabaseClient<Database>) {
  const { data: allowed, error } = await supabase.rpc("is_internal");
  if (error || !allowed)
    throw new Error("Tu cuenta no tiene permisos internos. Contacta al owner.");
}

export const getWorkspace = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(z.object({ days: z.number().int().min(1).max(365).default(30) }))
  .handler(async ({ context, data }) => {
    const db = context.supabase;
    await assertInternal(db);
    const owner = await db.rpc("is_owner");
    if (owner.error) throw new Error(owner.error.message);
    // Page through operational records; counts and activity come from SQL aggregates.
    const load = async <
      T extends
        "businesses" | "branches" | "devices" | "destinations" | "plate_lots" | "change_requests",
    >(
      table: T,
    ) => {
      const rows = [];
      let offset = 0;
      while (true) {
        const r = await db
          .from(table)
          .select("*")
          .order("id")
          .range(offset, offset + 999);
        if (r.error) throw new Error(r.error.message);
        rows.push(...r.data);
        if (r.data.length < 1000) break;
        offset += 1000;
      }
      return rows;
    };
    const [
      businesses,
      branches,
      devices,
      destinations,
      lots,
      requests,
      history,
      movements,
      logs,
      profiles,
      roles,
      summary,
      activity,
    ] = await Promise.all([
      load("businesses"),
      load("branches"),
      load("devices"),
      load("destinations"),
      load("plate_lots"),
      load("change_requests"),
      db
        .from("destination_history")
        .select("*")
        .order("created_at", { ascending: false })
        .limit(100),
      db
        .from("inventory_movements")
        .select("*")
        .order("created_at", { ascending: false })
        .limit(100),
      db.from("audit_logs").select("*").order("created_at", { ascending: false }).limit(30),
      owner.data
        ? db.from("profiles").select("*")
        : db.from("profiles").select("*").eq("id", context.userId),
      owner.data
        ? db.from("user_roles").select("*")
        : db.from("user_roles").select("*").eq("user_id", context.userId),
      db.rpc("dashboard_summary", { days: data.days }),
      db.rpc("device_activity"),
    ]);
    for (const result of [history, movements, logs, profiles, roles, summary, activity])
      if (result.error) throw new Error(result.error.message);
    return {
      businesses,
      branches,
      devices,
      destinations,
      lots,
      requests,
      history: history.data ?? [],
      movements: movements.data ?? [],
      logs: logs.data ?? [],
      profiles: profiles.data ?? [],
      roles: roles.data ?? [],
      summary: summarySchema.parse(summary.data),
      activity: activitySchema.parse(activity.data),
      userId: context.userId,
    };
  });

export const saveRecord = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(mutationSchema)
  .handler(async ({ data, context }) => {
    await assertInternal(context.supabase);
    let result;
    // Narrow each table to its schema so arbitrary columns and identifiers cannot be supplied.
    switch (data.table) {
      case "businesses":
        result = data.id
          ? await context.supabase
              .from("businesses")
              .update(data.values)
              .eq("id", data.id)
              .select("id")
              .single()
          : await context.supabase.from("businesses").insert(data.values).select("id").single();
        break;
      case "branches":
        result = data.id
          ? await context.supabase
              .from("branches")
              .update(data.values)
              .eq("id", data.id)
              .select("id")
              .single()
          : await context.supabase.from("branches").insert(data.values).select("id").single();
        break;
      case "devices": {
        const values = { ...data.values, physical_code: data.values.physical_code ?? null };
        result = data.id
          ? await context.supabase
              .from("devices")
              .update(values)
              .eq("id", data.id)
              .select("id")
              .single()
          : await context.supabase
              .from("devices")
              .insert({ ...values, received_at: new Date().toISOString() })
              .select("id")
              .single();
        break;
      }
      case "destinations": {
        const r = await context.supabase.rpc("change_plate_destination", {
          _device_id: data.values.device_id,
          _url: data.values.destination_url,
          _type: data.values.destination_type,
          _requested_by: data.values.requested_by,
          _channel: data.values.channel,
          _notes: data.values.notes,
          _is_active: data.values.is_active,
          ...(data.values.request_id ? { _request_id: data.values.request_id } : {}),
        });
        if (r.error || !r.data)
          throw new Error(r.error?.message ?? "No se pudo guardar el destino.");
        return { id: r.data };
      }
    }
    if (result.error) throw new Error(result.error.message);
    return result.data;
  });

export const saveProfile = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(
    z.object({
      full_name: z.string().trim().min(1).max(150),
      preferences: z.object({ digest: z.boolean() }),
    }),
  )
  .handler(async ({ data, context }) => {
    await assertInternal(context.supabase);
    const result = await context.supabase
      .from("profiles")
      .update(data)
      .eq("id", context.userId)
      .select("id")
      .single();
    if (result.error) throw new Error(result.error.message);
    return result.data;
  });

export const createStaff = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(staffSchema)
  .handler(async ({ data, context }) => {
    await assertInternal(context.supabase);
    const role = await context.supabase.rpc("is_owner");
    if (role.error || !role.data) throw new Error("Solo el owner puede crear usuarios internos.");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const created = await supabaseAdmin.auth.admin.createUser({
      email: data.email,
      password: data.password,
      email_confirm: true,
      user_metadata: { full_name: data.full_name },
    });
    if (created.error || !created.data.user)
      throw new Error(created.error?.message ?? "No se pudo crear el usuario.");
    // Caller-scoped RPC rechecks Owner and atomically assigns Operator with an audit record.
    const assigned = await context.supabase.rpc("provision_operator", {
      _user_id: created.data.user.id,
    });
    if (assigned.error || !assigned.data) {
      const cleanup = await supabaseAdmin.auth.admin.deleteUser(created.data.user.id);
      if (cleanup.error) {
        console.error("Staff cleanup failed", {
          userId: created.data.user.id,
          error: cleanup.error.message,
        });
        throw new Error(
          "No se asignaron permisos y no se pudo retirar la cuenta. El owner debe revisar el acceso.",
        );
      }
      throw new Error("No se pudieron asignar los permisos.");
    }
    return { id: created.data.user.id };
  });

export const recordMovement = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(movementSchema)
  .handler(async ({ data, context }) => {
    await assertInternal(context.supabase);
    // The database function checks the role, locks the device and rejects inconsistent transitions.
    const result = await context.supabase.rpc("record_inventory_movement", {
      _device_id: data.device_id,
      _movement: data.movement,
      _notes: data.notes,
      _retire: data.retire,
      ...(data.business_id ? { _business_id: data.business_id } : {}),
      ...(data.branch_id ? { _branch_id: data.branch_id } : {}),
    });
    if (result.error) throw new Error(result.error.message);
    return { id: result.data };
  });

export const reservePlateLot = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(
    z.object({ start_code: z.string().trim().max(7), quantity: z.number().int().min(1).max(5000) }),
  )
  .handler(async ({ data, context }) => {
    await assertInternal(context.supabase);
    const start = normalizePhysicalCode(data.start_code);
    if (!start) throw new Error("Usa un código entre 000001 y 9999999.");
    const result = await context.supabase.rpc("reserve_plate_lot", {
      _start_code: start,
      _quantity: data.quantity,
    });
    if (result.error) throw new Error(result.error.message);
    return { id: result.data };
  });

export const importPlateCodes = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(
    z.object({
      codes: z.array(z.string().trim().max(7)).min(1).max(5000),
      lot_id: z.string().uuid().nullable(),
      received: z.boolean().default(true),
    }),
  )
  .handler(async ({ data, context }) => {
    await assertInternal(context.supabase);
    const codes = data.codes.map((code) => {
      const normalized = normalizePhysicalCode(code);
      if (!normalized) throw new Error(`Código inválido: ${code}`);
      return normalized;
    });
    const result = await context.supabase.rpc("import_plates", {
      _codes: codes,
      _received: data.received,
      ...(data.lot_id ? { _lot_id: data.lot_id } : {}),
    });
    if (result.error) throw new Error(result.error.message);
    return z.object({ count: z.number().int(), codes: z.array(z.string()) }).parse(result.data);
  });

export const markPlateReceived = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(z.object({ device_id: z.string().uuid() }))
  .handler(async ({ data, context }) => {
    await assertInternal(context.supabase);
    const result = await context.supabase.rpc("mark_plate_received", {
      _device_id: data.device_id,
    });
    if (result.error) throw new Error(result.error.message);
    return { ok: true };
  });

// Last redirect and total per device, aggregated in the database (no row limit); internal roles only.
export const getDeviceActivity = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await assertInternal(context.supabase);
    const r = await context.supabase.rpc("device_activity");
    if (r.error) throw new Error(r.error.message);
    const parsed = activitySchema.parse(r.data);
    const last: Record<string, string> = {};
    const counts: Record<string, number> = {};
    for (const d of parsed.devices) {
      if (d.last) last[d.device_id] = d.last;
      counts[d.device_id] = d.total;
    }
    return { last, counts, latest: parsed.latest };
  });

export const createChangeRequest = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(requestSchema)
  .handler(async ({ data, context }) => {
    await assertInternal(context.supabase);
    const r = await context.supabase.rpc("create_change_request", {
      _device_id: data.device_id,
      _url: data.requested_url,
      _requested_by: data.requested_by,
      _channel: data.channel,
      _notes: data.notes,
    });
    if (r.error || !r.data)
      throw new Error(r.error?.message ?? "No se pudo registrar la solicitud.");
    return { id: r.data };
  });

export const cancelChangeRequest = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(z.object({ request_id: z.string().uuid() }))
  .handler(async ({ data, context }) => {
    await assertInternal(context.supabase);
    const r = await context.supabase.rpc("cancel_change_request", { _request_id: data.request_id });
    if (r.error) throw new Error(r.error.message);
    return { ok: true };
  });

export const getPlateTrace = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(traceSchema)
  .handler(async ({ data, context }) => {
    await assertInternal(context.supabase);
    const start = data.page * 50;
    const [assignments, history] = await Promise.all([
      context.supabase
        .from("device_assignments")
        .select("*", { count: "exact" })
        .eq("device_id", data.device_id)
        .order("started_at", { ascending: false })
        .order("id")
        .range(start, start + 49),
      context.supabase
        .from("destination_history")
        .select("*", { count: "exact" })
        .eq("device_id", data.device_id)
        .order("created_at", { ascending: false })
        .order("id")
        .range(start, start + 49),
    ]);
    if (assignments.error) throw new Error(assignments.error.message);
    if (history.error) throw new Error(history.error.message);
    return {
      assignments: assignments.data ?? [],
      history: history.data ?? [],
      assignmentCount: assignments.count ?? 0,
      historyCount: history.count ?? 0,
    };
  });

export const saveLotDetails = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(lotDetailsSchema)
  .handler(async ({ data, context }) => {
    await assertInternal(context.supabase);
    const r = await context.supabase.rpc("save_lot_details", {
      _lot_id: data.lot_id,
      _supplier: data.supplier,
      ...(data.cost_total !== null ? { _cost_total: data.cost_total } : {}),
      ...(data.ordered_on ? { _ordered_on: data.ordered_on } : {}),
      ...(data.production_due_on ? { _production_due_on: data.production_due_on } : {}),
      ...(data.shipped_on ? { _shipped_on: data.shipped_on } : {}),
      _status: data.status,
      _notes: data.notes,
      _documentation: data.documentation,
    });
    if (r.error) throw new Error(r.error.message);
    return { id: r.data };
  });

export const reinstatePlate = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(reinstateSchema)
  .handler(async ({ data, context }) => {
    await assertInternal(context.supabase);
    const owner = await context.supabase.rpc("is_owner");
    if (owner.error || !owner.data)
      throw new Error("Solo el Owner puede autorizar el reingreso de una baja definitiva.");
    const r = await context.supabase.rpc("record_inventory_movement", {
      _device_id: data.device_id,
      _movement: "entrada",
      _notes: data.reason,
      _retire: false,
    });
    if (r.error) throw new Error(r.error.message);
    return { id: r.data };
  });

export const getInventoryHistory = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(inventoryHistorySchema)
  .handler(async ({ data, context }) => {
    await assertInternal(context.supabase);
    let query = context.supabase.from("inventory_movements").select("*", { count: "exact" });
    if (data.device_id) query = query.eq("device_id", data.device_id);
    const r = await query
      .order("created_at", { ascending: false })
      .order("id")
      .range(data.page * 50, data.page * 50 + 49);
    if (r.error) throw new Error(r.error.message);
    return { movements: r.data ?? [], count: r.count ?? 0 };
  });

export const getAnalyticsReport = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(analyticsFiltersSchema)
  .handler(async ({ data, context }) => {
    await assertInternal(context.supabase);
    const r = await context.supabase.rpc("analytics_report", {
      _from: data.from,
      _to: data.to,
      ...(data.business_id ? { _business_id: data.business_id } : {}),
    });
    if (r.error) throw new Error(r.error.message);
    return analyticsReportSchema.parse(r.data);
  });
