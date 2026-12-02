import { useState, useTransition, type FormEvent } from "react";
import { useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { ChevronLeft, ChevronRight, Loader2, ShieldCheck } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { inventoryHistoryOptions, type Workspace } from "@/lib/admin/query";
import { reinstatePlate } from "@/lib/admin/admin.functions";
import { movementLabels } from "@/lib/admin/rules";
import { dateTimeLabel } from "@/lib/admin/operations";
import { Section, Empty, Status } from "./common";

export function InventoryHistory({ workspace }: { workspace: Workspace }) {
  const [page, setPage] = useState(0);
  const [plate, setPlate] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const { data } = useSuspenseQuery(inventoryHistoryOptions(page, plate));
  return (
    <Section
      title="Historial de movimientos"
      action={
        <select
          aria-label="Placa del historial"
          className="select-input !w-auto max-w-48"
          value={plate ?? ""}
          onChange={(e) =>
            startTransition(() => {
              setPlate(e.target.value || null);
              setPage(0);
            })
          }
        >
          <option value="">Todas las placas</option>
          {workspace.devices.map((d) => (
            <option key={d.id} value={d.id}>
              {d.physical_code ?? d.internal_code}
            </option>
          ))}
        </select>
      }
    >
      {data.movements.length ? (
        <div className="overflow-x-auto">
          <table className="data-table">
            <thead>
              <tr>
                <th>Placa</th>
                <th>Movimiento</th>
                <th>Anterior</th>
                <th>Nuevo</th>
                <th>Motivo</th>
                <th>Operador</th>
                <th>Fecha</th>
              </tr>
            </thead>
            <tbody>
              {data.movements.map((m) => (
                <tr key={m.id}>
                  <td className="font-mono text-primary">
                    {workspace.devices.find((d) => d.id === m.device_id)?.physical_code ??
                      m.device_id}
                  </td>
                  <td>
                    {movementLabels[m.movement_type as keyof typeof movementLabels] ??
                      m.movement_type}
                  </td>
                  <td>
                    {m.previous_status ? <Status status={m.previous_status} /> : "No registrado"}
                  </td>
                  <td>{m.new_status ? <Status status={m.new_status} /> : "No registrado"}</td>
                  <td className="text-muted-foreground max-w-72 whitespace-pre-wrap break-words">
                    {m.notes || "—"}
                  </td>
                  <td>
                    {m.operator_name ||
                      workspace.profiles.find((p) => p.id === m.created_by)?.full_name ||
                      m.created_by ||
                      "No registrado"}
                  </td>
                  <td className="whitespace-nowrap text-muted-foreground">
                    {dateTimeLabel(m.created_at)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <Empty
          title="Sin movimientos"
          description="No hay movimientos registrados para esta selección."
        />
      )}
      <div className="flex items-center justify-between gap-3 p-4 text-xs text-muted-foreground">
        <span>
          {data.count
            ? `${page * 50 + 1}–${Math.min((page + 1) * 50, data.count)} de ${data.count}`
            : "0 movimientos"}
          {pending && <Loader2 size={12} className="inline ml-2 animate-spin" />}
        </span>
        <div className="flex gap-2">
          <Button
            variant="outline"
            size="icon"
            aria-label="Movimientos anteriores"
            disabled={!page || pending}
            onClick={() => startTransition(() => setPage(page - 1))}
          >
            <ChevronLeft />
          </Button>
          <Button
            variant="outline"
            size="icon"
            aria-label="Movimientos siguientes"
            disabled={(page + 1) * 50 >= data.count || pending}
            onClick={() => startTransition(() => setPage(page + 1))}
          >
            <ChevronRight />
          </Button>
        </div>
      </div>
    </Section>
  );
}

export function PlateReentryDialog({
  device,
  onClose,
}: {
  device: Workspace["devices"][number];
  onClose: () => void;
}) {
  const save = useServerFn(reinstatePlate);
  const qc = useQueryClient();
  const [reason, setReason] = useState("");
  const [authorized, setAuthorized] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!authorized) return;
    setBusy(true);
    setError("");
    try {
      await save({ data: { device_id: device.id, reason, authorize: true } });
      await Promise.all([
        qc.invalidateQueries({ queryKey: ["workspace"] }),
        qc.invalidateQueries({ queryKey: ["inventoryHistory"] }),
        qc.invalidateQueries({ queryKey: ["plateTrace"] }),
      ]);
      toast.success("Reingreso autorizado y registrado");
      onClose();
    } catch (e) {
      setError(e instanceof Error ? e.message : "No se pudo autorizar el reingreso");
    } finally {
      setBusy(false);
    }
  }
  return (
    <Dialog
      open
      onOpenChange={(o) => {
        if (!o && !busy) onClose();
      }}
    >
      <DialogContent>
        <DialogTitle>Autorización especial de reingreso</DialogTitle>
        <DialogDescription>
          Placa {device.physical_code ?? device.internal_code} · baja definitiva
        </DialogDescription>
        <form onSubmit={submit} className="space-y-4">
          <label className="field-label">
            Motivo
            <Input
              required
              minLength={1}
              maxLength={500}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
            />
          </label>
          <label className="flex items-start gap-3 text-xs">
            <input
              type="checkbox"
              checked={authorized}
              onChange={(e) => setAuthorized(e.target.checked)}
              required
            />
            <span>Autorizo como Owner el reingreso de esta placa retirada.</span>
          </label>
          {error && (
            <p role="alert" className="text-xs text-destructive">
              {error}
            </p>
          )}
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" disabled={busy} onClick={onClose}>
              Cancelar
            </Button>
            <Button disabled={busy || !authorized || !reason.trim()}>
              {busy ? <Loader2 className="animate-spin" /> : <ShieldCheck />}Autorizar reingreso
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
