import { useState, type FormEvent } from "react";
import { useServerFn } from "@tanstack/react-start";
import { useQueryClient } from "@tanstack/react-query";
import { Loader2, Save } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import type { Tables } from "@/integrations/supabase/types";
import { saveLotDetails } from "@/lib/admin/admin.functions";
import { lotStates, lotStateLabels, unitCost } from "@/lib/admin/logistics";

export function LotEditor({
  lot,
  received,
  onClose,
}: {
  lot: Tables<"plate_lots">;
  received: number;
  onClose: () => void;
}) {
  const save = useServerFn(saveLotDetails);
  const qc = useQueryClient();
  const [supplier, setSupplier] = useState(lot.supplier);
  const [cost, setCost] = useState(lot.cost_total === null ? "" : String(lot.cost_total));
  const [ordered, setOrdered] = useState(lot.ordered_on ?? "");
  const [production, setProduction] = useState(lot.production_due_on ?? "");
  const [shipped, setShipped] = useState(lot.shipped_on ?? "");
  const [status, setStatus] = useState(lot.status);
  const [notes, setNotes] = useState(lot.notes);
  const [docs, setDocs] = useState(
    Array.isArray(lot.documentation)
      ? lot.documentation.filter((d): d is string => typeof d === "string").join("\n")
      : "",
  );
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const unit = unitCost(cost === "" ? null : Number(cost), lot.quantity);
  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      await save({
        data: {
          lot_id: lot.id,
          supplier,
          cost_total: cost === "" ? null : Number(cost),
          ordered_on: ordered || null,
          production_due_on: production || null,
          shipped_on: shipped || null,
          status: status as (typeof lotStates)[number],
          notes,
          documentation: docs
            .split(/\r?\n/)
            .map((d) => d.trim())
            .filter(Boolean),
        },
      });
      await qc.invalidateQueries({ queryKey: ["workspace"] });
      toast.success("Lote actualizado");
      onClose();
    } catch (e) {
      setError(e instanceof Error ? e.message : "No se pudo guardar el lote");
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
      <DialogContent className="sm:max-w-2xl max-h-[90dvh] overflow-y-auto">
        <DialogTitle>{lot.code}</DialogTitle>
        <DialogDescription>
          {lot.first_code}–{lot.last_code} · {lot.quantity} placas · {received} recibidas
        </DialogDescription>
        <form onSubmit={submit} className="grid sm:grid-cols-2 gap-4">
          <label className="field-label sm:col-span-2">
            Proveedor
            <Input value={supplier} maxLength={150} onChange={(e) => setSupplier(e.target.value)} />
          </label>
          <label className="field-label">
            Costo total (MXN)
            <Input
              type="number"
              min={0}
              max={999999999999}
              step="0.01"
              value={cost}
              onChange={(e) => setCost(e.target.value)}
            />
          </label>
          <label className="field-label">
            Costo unitario (MXN)
            <Input readOnly value={unit === null ? "" : unit.toFixed(4)} />
          </label>
          <label className="field-label">
            Fecha de pedido
            <Input type="date" value={ordered} onChange={(e) => setOrdered(e.target.value)} />
          </label>
          <label className="field-label">
            Producción estimada
            <Input type="date" value={production} onChange={(e) => setProduction(e.target.value)} />
          </label>
          <label className="field-label">
            Fecha de envío
            <Input type="date" value={shipped} onChange={(e) => setShipped(e.target.value)} />
          </label>
          <label className="field-label">
            Primera recepción (UTC)
            <Input readOnly value={lot.received_on ?? ""} />
          </label>
          <label className="field-label sm:col-span-2">
            Estado
            <select
              className="select-input"
              value={status}
              onChange={(e) => setStatus(e.target.value)}
            >
              {lotStates
                .filter(
                  (s) =>
                    lotStates.indexOf(s) >=
                    lotStates.indexOf(lot.status as (typeof lotStates)[number]),
                )
                .map((s) => (
                  <option
                    key={s}
                    value={s}
                    disabled={
                      (s === "recibido_parcial" && (received === 0 || received >= lot.quantity)) ||
                      (["recibido_completo", "cerrado"].includes(s) && received !== lot.quantity)
                    }
                  >
                    {lotStateLabels[s]}
                  </option>
                ))}
            </select>
          </label>
          <label className="field-label sm:col-span-2">
            Notas
            <textarea
              className="select-input min-h-24 resize-y"
              value={notes}
              maxLength={2000}
              onChange={(e) => setNotes(e.target.value)}
            />
          </label>
          <label className="field-label sm:col-span-2">
            Documentación
            <textarea
              className="select-input min-h-24 resize-y"
              value={docs}
              onChange={(e) => setDocs(e.target.value)}
              placeholder="https://"
            />
          </label>
          {error && (
            <p role="alert" className="sm:col-span-2 text-xs text-destructive">
              {error}
            </p>
          )}
          <div className="sm:col-span-2 flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={onClose} disabled={busy}>
              Cancelar
            </Button>
            <Button disabled={busy}>
              {busy ? <Loader2 className="animate-spin" /> : <Save />}Guardar lote
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
