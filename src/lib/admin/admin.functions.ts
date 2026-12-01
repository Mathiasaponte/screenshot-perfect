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
    // Page through operational records; counts and activity come from SQL aggregates.
    const load = async <
      T extends "businesses" | "branches" | "devices" | "destinations" | "plate_lots",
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
      db.from("profiles").select("*"),
      db.from("user_roles").select("*"),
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
      case "destinations":
        result = await context.supabase
          .from("destinations")
          .upsert(data.values, { onConflict: "device_id" })
          .select("id")
          .single();
        break;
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
  .inputValidator(
    z.object({
      email: z.email(),
      full_name: z.string().trim().min(1).max(150),
      password: z.string().min(12).max(128),
      role: z.enum(["owner", "operator"]),
    }),
  )
  .handler(async ({ data, context }) => {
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
    const assigned = await supabaseAdmin
      .from("user_roles")
      .insert({ user_id: created.data.user.id, role: data.role });
    if (assigned.error) {
      await supabaseAdmin.auth.admin.deleteUser(created.data.user.id);
      throw new Error("No se pudieron asignar los permisos.");
    }
    await context.supabase.from("audit_logs").insert({
      actor_id: context.userId,
      action: "CREATE_STAFF",
      entity_type: "user_roles",
      entity_id: created.data.user.id,
      metadata: { role: data.role },
    });
    return { id: created.data.user.id };
  });

export const recordMovement = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(movementSchema)
  .handler(async ({ data, context }) => {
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
