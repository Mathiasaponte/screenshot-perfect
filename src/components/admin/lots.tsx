import { useState, type FormEvent } from "react";
import { useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Layers3, Plus, Download, Upload, PackageCheck, Eye, Loader2, Pencil } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { workspaceOptions } from "@/lib/admin/query";
import { importPlateCodes, markPlateReceived, reservePlateLot } from "@/lib/admin/admin.functions";
import { nextPhysicalCode, plateDisplayState } from "@/lib/admin/rules";
import { previewPlateCsv, toPlateLotCsv, type PlateCsvPreview } from "@/lib/admin/plates";
import { PageHeading, Section, Empty, Status, dateLabel } from "./common";
import { LotEditor } from "./lot-editor";
import { lotStateLabels } from "@/lib/admin/logistics";
import { ContextActions, RecordActions } from "./context-actions";

function downloadText(filename: string, content: string, type = "text/csv;charset=utf-8") {
  const url = URL.createObjectURL(new Blob([content], { type }));
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  anchor.click();
  URL.revokeObjectURL(url);
}
export function Lots() {
  const { data } = useSuspenseQuery(workspaceOptions());
  const [reserve, setReserve] = useState(false);
  const [importing, setImporting] = useState(false);
  const [selected, setSelected] = useState<string | null>(null);
  const [editing, setEditing] = useState<string | null>(null);
  const receive = useServerFn(markPlateReceived);
  const qc = useQueryClient();
  const [busyId, setBusyId] = useState("");
  const selectedLot = data.lots.find((l) => l.id === selected);
  const editingLot = data.lots.find((l) => l.id === editing);
  const selectedDevices = selected
    ? data.devices
        .filter((d) => d.lot_id === selected)
        .sort((a, b) => (a.physical_code ?? "").localeCompare(b.physical_code ?? ""))
    : [];
  function exportLot(lotId: string) {
    const lot = data.lots.find((l) => l.id === lotId);
    if (!lot) return;
    const devices = data.devices
      .filter((d) => d.lot_id === lotId)
      .sort((a, b) => (a.physical_code ?? "").localeCompare(b.physical_code ?? ""));
    downloadText(
      `${lot.code}.csv`,
      toPlateLotCsv(
        devices.map((d) => ({
          codigo: d.physical_code ?? "",
          estado: plateDisplayState(
            d,
            data.destinations.some((x) => x.device_id === d.id && x.is_active),
          ),
          lote: lot.code,
        })),
      ),
    );
    toast.success(`Lote ${lot.code} exportado`);
  }
  async function markReceived(id: string) {
    setBusyId(id);
    try {
      await receive({ data: { device_id: id } });
      await qc.invalidateQueries({ queryKey: ["workspace"] });
      toast.success("Recepción física registrada");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "No se pudo registrar la recepción");
    } finally {
      setBusyId("");
    }
  }
  return (
    <>
      <PageHeading
        title="Lotes de fabricación"
        description="Fabricación, costos y recepción de placas."
      >
        <Button variant="outline" onClick={() => setImporting(true)}>
          <Upload />
          Importar CSV
        </Button>
        <Button onClick={() => setReserve(true)}>
          <Plus />
          Reservar lote
        </Button>
      </PageHeading>
      <Section
        title="Lotes"
        action={<span className="text-[10px] text-muted-foreground">{data.lots.length} lotes</span>}
      >
        {data.lots.length ? (
          <div className="overflow-x-auto">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Lote</th>
                  <th>Proveedor</th>
                  <th>Rango</th>
                  <th>Cantidad</th>
                  <th>Recibidas</th>
                  <th>Reserva</th>
                  <th>Costo MXN</th>
                  <th>Unitario MXN</th>
                  <th>Estado</th>
                  <th className="text-right">Acciones</th>
                </tr>
              </thead>
              <tbody>
                {data.lots.map((lot) => {
                  const devices = data.devices.filter((d) => d.lot_id === lot.id);
                  const actions = [
                    { label: "Editar lote", icon: Pencil, run: () => setEditing(lot.id) },
                    { label: "Consultar códigos", icon: Eye, run: () => setSelected(lot.id) },
                    { label: "Exportar CSV", icon: Download, run: () => exportLot(lot.id) },
                  ];
                  return (
                    <ContextActions key={lot.id} actions={actions}>
                      <tr>
                        <td className="font-mono text-primary">{lot.code}</td>
                        <td>{lot.supplier || "—"}</td>
                        <td className="font-mono">
                          {lot.first_code} – {lot.last_code}
                        </td>
                        <td>{lot.quantity}</td>
                        <td>
                          {devices.filter((d) => d.received_at).length} / {lot.quantity}
                        </td>
                        <td className="text-muted-foreground">{dateLabel(lot.created_at)}</td>
                        <td className="font-mono">
                          {lot.cost_total?.toLocaleString("es-MX", { minimumFractionDigits: 2 }) ??
                            "—"}
                        </td>
                        <td className="font-mono">
                          {lot.cost_unit?.toLocaleString("es-MX", { maximumFractionDigits: 4 }) ??
                            "—"}
                        </td>
                        <td>
                          <span className="status-badge">
                            {lotStateLabels[lot.status as keyof typeof lotStateLabels] ??
                              lot.status}
                          </span>
                        </td>
                        <td>
                          <div className="flex justify-end gap-1">
                            <RecordActions actions={actions} label={`Acciones de ${lot.code}`} />
                            <Button
                              variant="ghost"
                              size="icon"
                              title="Editar lote"
                              aria-label={`Editar ${lot.code}`}
                              onClick={() => setEditing(lot.id)}
                            >
                              <Pencil />
                            </Button>
                            <Button
                              variant="ghost"
                              size="icon"
                              title="Consultar códigos"
                              aria-label={`Consultar ${lot.code}`}
                              onClick={() => setSelected(lot.id)}
                            >
                              <Eye />
                            </Button>
                            <Button variant="outline" size="sm" onClick={() => exportLot(lot.id)}>
                              <Download />
                              CSV fabricante
                            </Button>
                          </div>
                        </td>
                      </tr>
                    </ContextActions>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <Empty
            title="Todavía no hay lotes"
            description="Reserva un rango consecutivo para preparar tu primera fabricación."
          />
        )}
      </Section>
      {selectedLot && (
        <>
          <div className="h-6" />
          <Section
            title={`${selectedLot.code} · ${selectedLot.first_code}–${selectedLot.last_code}`}
            action={
              <Button variant="ghost" size="sm" onClick={() => setSelected(null)}>
                Cerrar
              </Button>
            }
          >
            <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4 p-4 text-xs border-b border-border">
              {[
                ["Pedido", selectedLot.ordered_on],
                ["Producción estimada", selectedLot.production_due_on],
                ["Envío", selectedLot.shipped_on],
                ["Recepción (UTC)", selectedLot.received_on],
              ].map(([label, value]) => (
                <div key={label}>
                  <p className="text-muted-foreground mb-1">{label}</p>
                  <p>{value ? dateLabel(`${value}T12:00:00`) : "—"}</p>
                </div>
              ))}
              {selectedLot.notes && (
                <p className="sm:col-span-2 lg:col-span-4 whitespace-pre-wrap break-words">
                  {selectedLot.notes}
                </p>
              )}
              {Array.isArray(selectedLot.documentation) &&
                selectedLot.documentation
                  .filter((d): d is string => typeof d === "string")
                  .map((url) => (
                    <Button
                      key={url}
                      variant="link"
                      asChild
                      className="justify-start h-auto p-0 min-w-0"
                    >
                      <a href={url} target="_blank" rel="noopener noreferrer" className="truncate">
                        {url}
                      </a>
                    </Button>
                  ))}
            </div>
            <div className="overflow-x-auto max-h-[520px] overflow-y-auto">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Código</th>
                    <th>Estado</th>
                    <th>Recepción</th>
                    <th className="text-right">Acción</th>
                  </tr>
                </thead>
                <tbody>
                  {selectedDevices.map((device) => (
                    <tr key={device.id}>
                      <td className="font-mono text-primary">{device.physical_code}</td>
                      <td>
                        <Status
                          status={plateDisplayState(
                            device,
                            data.destinations.some((d) => d.device_id === device.id && d.is_active),
                          )}
                        />
                      </td>
                      <td className="text-muted-foreground">{dateLabel(device.received_at)}</td>
                      <td className="text-right">
                        <Button
                          variant="outline"
                          size="sm"
                          disabled={
                            Boolean(device.received_at) ||
                            Boolean(device.retired_at) ||
                            busyId === device.id
                          }
                          onClick={() => markReceived(device.id)}
                        >
                          {busyId === device.id ? (
                            <Loader2 className="animate-spin" />
                          ) : (
                            <PackageCheck />
                          )}
                          {device.received_at ? "Recibida" : "Marcar recibida"}
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Section>
        </>
      )}
      {reserve && <ReserveDialog onClose={() => setReserve(false)} onCreated={setSelected} />}{" "}
      {importing && <ImportDialog onClose={() => setImporting(false)} />}
      {editingLot && (
        <LotEditor
          lot={editingLot}
          received={data.devices.filter((d) => d.lot_id === editing && d.received_at).length}
          onClose={() => setEditing(null)}
        />
      )}
    </>
  );
}
function ReserveDialog({
  onClose,
  onCreated,
}: {
  onClose: () => void;
  onCreated: (id: string) => void;
}) {
  const { data } = useSuspenseQuery(workspaceOptions());
  const [start, setStart] = useState(nextPhysicalCode(data.devices.map((d) => d.physical_code)));
  const [quantity, setQuantity] = useState("100");
  const [error, setError] = useState("");
  const save = useServerFn(reservePlateLot);
  const qc = useQueryClient();
  const [busy, setBusy] = useState(false);
  async function submit(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      const result = await save({ data: { start_code: start, quantity: Number(quantity) } });
      await qc.invalidateQueries({ queryKey: ["workspace"] });
      toast.success("Lote reservado sin duplicados");
      onCreated(result.id);
      onClose();
    } catch (e) {
      setError(e instanceof Error ? e.message : "No se pudo reservar el lote");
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
      <DialogContent>
        <DialogTitle>Reservar lote de códigos</DialogTitle>
        <DialogDescription>
          Se comprobará todo el rango antes de guardar. Si hay un duplicado, no se reservará ninguna
          placa.
        </DialogDescription>
        <form onSubmit={submit} className="space-y-4">
          <label className="field-label">
            Primer código
            <Input
              inputMode="numeric"
              required
              maxLength={7}
              value={start}
              onChange={(e) => setStart(e.target.value)}
            />
          </label>
          <label className="field-label">
            Cantidad
            <Input
              type="number"
              required
              min={1}
              max={5000}
              value={quantity}
              onChange={(e) => setQuantity(e.target.value)}
            />
          </label>
          {error && (
            <p role="alert" className="text-xs text-destructive">
              {error}
            </p>
          )}
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={onClose}>
              Cancelar
            </Button>
            <Button disabled={busy}>
              {busy ? <Loader2 className="animate-spin" /> : <Layers3 />}Reservar códigos
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
function ImportDialog({ onClose }: { onClose: () => void }) {
  const { data } = useSuspenseQuery(workspaceOptions());
  const [preview, setPreview] = useState<PlateCsvPreview | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const save = useServerFn(importPlateCodes);
  const qc = useQueryClient();
  async function readFile(file: File | undefined) {
    setError("");
    setPreview(null);
    if (!file) return;
    if (file.size > 2_000_000) {
      setError("El CSV supera el máximo de 2 MB.");
      return;
    }
    try {
      setPreview(
        previewPlateCsv(
          await file.text(),
          data.devices.map((d) => d.physical_code),
        ),
      );
    } catch {
      setError("No se pudo leer el archivo.");
    }
  }
  async function confirm() {
    if (!preview || preview.errors.length || !preview.codes.length) return;
    setBusy(true);
    setError("");
    try {
      const result = await save({ data: { codes: preview.codes, lot_id: null, received: true } });
      await qc.invalidateQueries({ queryKey: ["workspace"] });
      toast.success(`${result.count} placas importadas`);
      onClose();
    } catch (e) {
      setError(e instanceof Error ? e.message : "No se pudo importar");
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
      <DialogContent>
        <DialogTitle>Importar placas recibidas</DialogTitle>
        <DialogDescription>
          El CSV necesita la columna «codigo». Se valida todo antes de confirmar y nunca se
          sobrescriben placas existentes.
        </DialogDescription>
        <div className="space-y-4">
          <label className="field-label">
            Archivo CSV
            <Input
              type="file"
              accept=".csv,text/csv"
              onChange={(e) => readFile(e.target.files?.[0])}
            />
          </label>
          {preview && (
            <div className="border border-border rounded-md p-4 text-xs space-y-2">
              <p>{preview.rows} códigos detectados</p>
              {preview.errors.length ? (
                <div role="alert" className="text-destructive max-h-40 overflow-y-auto space-y-1">
                  {preview.errors.map((error) => (
                    <p key={error}>{error}</p>
                  ))}
                </div>
              ) : (
                <p className="text-success">
                  Validación local superada. La base de datos volverá a comprobar duplicados al
                  confirmar.
                </p>
              )}
            </div>
          )}
          {error && (
            <p role="alert" className="text-xs text-destructive">
              {error}
            </p>
          )}
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={onClose}>
              Cancelar
            </Button>
            <Button
              disabled={busy || !preview || preview.errors.length > 0 || !preview.codes.length}
              onClick={confirm}
            >
              {busy ? <Loader2 className="animate-spin" /> : <Upload />}Confirmar importación
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
