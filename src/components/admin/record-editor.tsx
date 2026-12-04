import { useState, type FormEvent } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Loader2, Save } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { saveRecord } from "@/lib/admin/admin.functions";
import {
  mutationSchema,
  normalizeDestinationUrl,
  destinationUrl,
  deviceTypes,
  destinationTypes,
  normalizePhysicalCode,
  nextPhysicalCode,
  type EditableTable,
} from "@/lib/admin/rules";
import type { Workspace } from "@/lib/admin/query";
import { channelLabels, requestChannels } from "@/lib/admin/operations";
export type RecordRow = Record<string, string | number | boolean | null>;
type Field = {
  key: string;
  label: string;
  type?: string;
  required?: boolean;
  options?: { value: string; label: string }[];
};
const choices = (items: readonly string[]) =>
  items.map((value) => ({ value, label: value.charAt(0).toUpperCase() + value.slice(1) }));
const statuses: Field = {
  key: "status",
  label: "Estado",
  options: choices(["activo", "inactivo"]),
};
export const tableLabels = {
  businesses: "establecimiento",
  branches: "sucursal",
  devices: "placa",
  destinations: "destino",
};
export function RecordEditor({
  table,
  row,
  data,
  onClose,
  initialValues,
}: {
  table: EditableTable;
  row: RecordRow | null;
  data: Workspace;
  onClose: () => void;
  initialValues?: RecordRow;
}) {
  const [values, setValues] = useState<RecordRow>({ ...initialValues, ...row });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const queryClient = useQueryClient();
  const save = useServerFn(saveRecord);
  const businesses = data.businesses.map((b) => ({ value: b.id, label: b.name }));
  const branches = data.branches
    .filter((b) => b.business_id === values["business_id"])
    .map((b) => ({ value: b.id, label: b.name }));
  const fields: Field[] =
    table === "businesses"
      ? [
          { key: "name", label: "Nombre comercial", required: true },
          { key: "category", label: "Categoría" },
          { key: "contact_name", label: "Nombre de contacto" },
          { key: "phone", label: "Teléfono", type: "tel" },
          { key: "email", label: "Correo electrónico", type: "email" },
          { key: "notes", label: "Notas", type: "textarea" },
          statuses,
        ]
      : table === "branches"
        ? [
            { key: "name", label: "Nombre de sucursal", required: true },
            { key: "business_id", label: "Establecimiento", required: true, options: businesses },
            { key: "address", label: "Dirección" },
            { key: "city", label: "Ciudad" },
            { key: "state", label: "Estado / provincia" },
            { key: "postal_code", label: "Código postal" },
            { key: "latitude", label: "Latitud (opcional)", type: "number" },
            { key: "longitude", label: "Longitud (opcional)", type: "number" },
            statuses,
          ]
        : table === "devices"
          ? [
              { key: "physical_code", label: "Código físico", required: true },
              {
                key: "device_type",
                label: "Tipo de hardware",
                required: true,
                options: choices(deviceTypes),
              },
              { key: "business_id", label: "Establecimiento", options: businesses },
              { key: "branch_id", label: "Sucursal", options: branches },
              { key: "installation_location", label: "Ubicación dentro del establecimiento" },
            ]
          : [
              {
                key: "device_id",
                label: "Placa",
                required: true,
                options: data.devices.map((d) => ({
                  value: d.id,
                  label: d.physical_code ?? d.internal_code,
                })),
              },
              {
                key: "destination_type",
                label: "Tipo de destino",
                options: choices(destinationTypes),
              },
              { key: "destination_url", label: "URL de destino", required: true },
              { key: "requested_by", label: "Persona que solicitó el cambio (opcional)" },
              {
                key: "channel",
                label: "Canal de solicitud",
                options: requestChannels.map((value) => ({ value, label: channelLabels[value] })),
              },
              { key: "notes", label: "Notas de la solicitud", type: "textarea" },
            ];
  const defaultValue = (field: Field) =>
    field.key === "channel"
      ? "otro"
      : field.key === "status"
        ? "activo"
        : field.key === "device_type"
          ? "NFC + QR"
          : field.key === "destination_type"
            ? "otro"
            : field.key === "physical_code"
              ? nextPhysicalCode(data.devices.map((d) => d.physical_code))
              : "";
  async function submit(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      const payload: Record<string, unknown> = {};
      for (const field of fields) {
        let value: unknown = values[field.key] ?? defaultValue(field);
        if (field.type === "number") value = value === "" ? null : Number(value);
        if (["business_id", "branch_id"].includes(field.key) && !value) value = null;
        payload[field.key] = value;
      }
      if (table === "devices") {
        const code = normalizePhysicalCode(String(payload["physical_code"] ?? ""));
        if (!code) throw new Error("Usa un código entre 000001 y 9999999.");
        payload["physical_code"] = code;
      }
      if (table === "destinations") {
        const url = normalizeDestinationUrl(String(payload["destination_url"] ?? ""));
        if (!destinationUrl.safeParse(url).success)
          throw new Error("Escribe una dirección web válida, por ejemplo https://tusitio.com");
        payload["destination_url"] = url;
        payload["is_active"] = true;
        if (row?.["request_id"]) payload["request_id"] = row["request_id"];
      }
      const input = mutationSchema.parse({
        table,
        ...(row?.["id"] ? { id: row["id"] } : {}),
        values: payload,
      });
      await save({ data: input });
      await queryClient.invalidateQueries({ queryKey: ["workspace"] });
      await queryClient.invalidateQueries({ queryKey: ["plateTrace"] });
      toast.success("Cambios guardados");
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudieron guardar los cambios.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open && !busy) onClose();
      }}
    >
      <DialogContent className="max-h-[90svh] overflow-y-auto max-w-xl">
        <DialogTitle>
          {row?.["request_id"]
            ? "Aplicar solicitud"
            : `${row?.["id"] ? "Editar" : "Nueva"} ${tableLabels[table]}`}
        </DialogTitle>
        <DialogDescription>
          {table === "destinations"
            ? "El enlace físico permanente no cambiará."
            : table === "devices"
              ? "El código físico se asigna una sola vez; el estado y la activación se gestionan desde Inventario."
              : "Información del registro"}
        </DialogDescription>
        <form onSubmit={submit} className="space-y-6">
          <div className="form-grid">
            {fields.map((field) => (
              <label
                className={`field-label ${field.key === "destination_url" ? "sm:col-span-2" : ""}`}
                key={field.key}
              >
                {field.label}
                {field.options ? (
                  <select
                    aria-label={field.label}
                    className="select-input"
                    required={field.required}
                    value={String(values[field.key] ?? defaultValue(field))}
                    disabled={
                      (field.key === "device_id" && Boolean(row?.["id"])) ||
                      (table === "devices" && ["business_id", "branch_id"].includes(field.key)) ||
                      (Boolean(row?.["request_id"]) && field.key === "channel")
                    }
                    onChange={(event) =>
                      setValues((v) => ({
                        ...v,
                        [field.key]: event.target.value,
                        ...(field.key === "business_id" ? { branch_id: "" } : {}),
                      }))
                    }
                  >
                    <option value="">Seleccionar</option>
                    {field.options.map((o) => (
                      <option value={o.value} key={o.value}>
                        {o.label}
                      </option>
                    ))}
                  </select>
                ) : field.type === "textarea" ? (
                  <textarea
                    className="select-input min-h-24 resize-y"
                    maxLength={2000}
                    disabled={Boolean(row?.["request_id"])}
                    value={String(values[field.key] ?? "")}
                    onChange={(event) =>
                      setValues((v) => ({ ...v, [field.key]: event.target.value }))
                    }
                  />
                ) : (
                  <Input
                    type={field.type ?? "text"}
                    inputMode={
                      field.key === "destination_url"
                        ? "url"
                        : field.key === "physical_code"
                          ? "numeric"
                          : undefined
                    }
                    placeholder={
                      field.key === "destination_url"
                        ? "https://tusitio.com"
                        : field.key === "physical_code"
                          ? "000001"
                          : undefined
                    }
                    step={field.type === "number" ? "any" : undefined}
                    required={field.required}
                    disabled={
                      (field.key === "physical_code" && Boolean(row?.["physical_code"])) ||
                      (Boolean(row?.["request_id"]) &&
                        ["destination_url", "requested_by"].includes(field.key))
                    }
                    value={
                      field.type === "date"
                        ? String(values[field.key] ?? "").slice(0, 10)
                        : String(values[field.key] ?? defaultValue(field))
                    }
                    onChange={(event) =>
                      setValues((v) => ({ ...v, [field.key]: event.target.value }))
                    }
                  />
                )}
              </label>
            ))}
          </div>
          {error && (
            <p role="alert" className="text-destructive text-xs break-words">
              {error}
            </p>
          )}
          <div className="flex justify-end gap-2">
            <Button variant="outline" type="button" disabled={busy} onClick={onClose}>
              Cancelar
            </Button>
            <Button disabled={busy} type="submit">
              {busy ? <Loader2 className="animate-spin" /> : <Save />}Guardar {tableLabels[table]}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
