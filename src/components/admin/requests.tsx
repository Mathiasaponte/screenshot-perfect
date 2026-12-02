import { useState, type FormEvent } from "react";
import { useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { ArrowRight, ChevronLeft, ChevronRight, Eye, Loader2, Plus, Search, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { createChangeRequest, cancelChangeRequest } from "@/lib/admin/admin.functions";
import { workspaceOptions } from "@/lib/admin/query";
import {
  channelLabels,
  dateTimeLabel,
  requestChannels,
  requestSchema,
  requestStatusLabels,
} from "@/lib/admin/operations";
import { RecordEditor, type RecordRow } from "./record-editor";
import { Empty, PageHeading, Section } from "./common";

export function Requests() {
  const { data } = useSuspenseQuery(workspaceOptions());
  const query = useQueryClient();
  const create = useServerFn(createChangeRequest);
  const cancel = useServerFn(cancelChangeRequest);
  const [open, setOpen] = useState(false);
  const [apply, setApply] = useState<RecordRow | null>(null);
  const [detailId, setDetailId] = useState<string | null>(null);
  const [cancelId, setCancelId] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("pendiente");
  const [page, setPage] = useState(0);
  const plates = data.devices.filter((d) => d.business_id && !d.retired_at);
  const rows = data.requests
    .filter(
      (r) =>
        (status === "todos" || r.status === status) &&
        [r.physical_code, r.business_name, r.branch_name, r.requested_by, r.requested_url, r.notes]
          .join(" ")
          .toLowerCase()
          .includes(search.toLowerCase()),
    )
    .sort((a, b) => b.created_at.localeCompare(a.created_at));
  const detail = data.requests.find((r) => r.id === detailId);
  const refresh = async () => {
    await query.invalidateQueries({ queryKey: ["workspace"] });
    await query.invalidateQueries({ queryKey: ["plateTrace"] });
  };
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError("");
    const form = new FormData(event.currentTarget);
    try {
      const values = requestSchema.parse(Object.fromEntries(form));
      await create({ data: values });
      await refresh();
      setOpen(false);
      toast.success("Solicitud registrada");
    } catch (e) {
      setError(e instanceof Error ? e.message : "No se pudo registrar la solicitud");
    } finally {
      setBusy(false);
    }
  }
  async function confirmCancel() {
    if (!cancelId) return;
    setBusy(true);
    setError("");
    try {
      await cancel({ data: { request_id: cancelId } });
      await refresh();
      setCancelId(null);
      toast.success("Solicitud cancelada");
    } catch (e) {
      setError(e instanceof Error ? e.message : "No se pudo cancelar");
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      <PageHeading
        title="Solicitudes"
        description="Peticiones de cambios de destino y su seguimiento."
      >
        <Button
          disabled={!plates.length}
          onClick={() => {
            setOpen(true);
            setError("");
          }}
        >
          <Plus />
          Nueva solicitud
        </Button>
      </PageHeading>
      <Section
        title="Registro de solicitudes"
        action={
          <span className="text-[10px] text-muted-foreground">
            {data.requests.length} registros
          </span>
        }
      >
        <div className="flex flex-wrap gap-3 p-5 border-b border-border">
          <div className="relative flex-1 max-w-sm min-w-40">
            <Search size={15} className="absolute left-3 top-2.5 text-muted-foreground" />
            <Input
              aria-label="Buscar solicitudes"
              placeholder="Buscar placa, negocio o solicitante…"
              className="pl-9"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(0);
              }}
            />
          </div>
          <select
            className="select-input !w-auto"
            aria-label="Estado de solicitudes"
            value={status}
            onChange={(e) => {
              setStatus(e.target.value);
              setPage(0);
            }}
          >
            <option value="todos">Todos los estados</option>
            {Object.entries(requestStatusLabels).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </div>
        {rows.length ? (
          <div className="overflow-x-auto">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Placa / establecimiento</th>
                  <th>Solicitud</th>
                  <th>Canal / solicitante</th>
                  <th>Estado</th>
                  <th>Fecha</th>
                  <th className="text-right">Acciones</th>
                </tr>
              </thead>
              <tbody>
                {rows.slice(page * 10, page * 10 + 10).map((r) => (
                  <tr key={r.id}>
                    <td>
                      <p className="font-mono text-primary">{r.physical_code || "—"}</p>
                      <p>{r.business_name || "Sin establecimiento"}</p>
                      <p className="text-[10px] text-muted-foreground">
                        {r.branch_name || "Sin sucursal"}
                      </p>
                    </td>
                    <td className="max-w-64">
                      <p className="truncate" title={r.requested_url}>
                        {r.requested_url}
                      </p>
                      <p className="text-[10px] text-muted-foreground">
                        {r.operator_name || "Operador no registrado"}
                      </p>
                    </td>
                    <td>
                      {channelLabels[r.channel as keyof typeof channelLabels] ?? r.channel}
                      <p className="text-[10px] text-muted-foreground">
                        {r.requested_by || "No registrado"}
                      </p>
                    </td>
                    <td>
                      <span
                        className={`status-badge ${r.status === "aplicada" ? "status-activo" : r.status === "cancelada" ? "status-inactivo" : "status-disponible"}`}
                      >
                        {requestStatusLabels[r.status] ?? r.status}
                      </span>
                    </td>
                    <td className="text-muted-foreground">{dateTimeLabel(r.created_at)}</td>
                    <td>
                      <div className="flex justify-end gap-1">
                        <Button
                          variant="ghost"
                          size="icon"
                          title="Consultar solicitud"
                          aria-label="Consultar solicitud"
                          onClick={() => setDetailId(r.id)}
                        >
                          <Eye />
                        </Button>
                        {r.status === "pendiente" && (
                          <>
                            <Button
                              variant="ghost"
                              size="icon"
                              title="Aplicar solicitud"
                              aria-label="Aplicar solicitud"
                              onClick={() => {
                                const destination = data.destinations.find(
                                  (d) => d.device_id === r.device_id,
                                );
                                setApply({
                                  id: destination?.id ?? r.id,
                                  device_id: r.device_id,
                                  destination_url: r.requested_url,
                                  destination_type: destination?.destination_type ?? "otro",
                                  requested_by: r.requested_by,
                                  channel: r.channel,
                                  notes: r.notes,
                                  request_id: r.id,
                                });
                              }}
                            >
                              <ArrowRight />
                            </Button>
                            <Button
                              variant="ghost"
                              size="icon"
                              title="Cancelar solicitud"
                              aria-label="Cancelar solicitud"
                              onClick={() => {
                                setCancelId(r.id);
                                setError("");
                              }}
                            >
                              <X />
                            </Button>
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <Empty
            title="Sin solicitudes en esta vista"
            description={
              !plates.length
                ? "Primero asigna una placa a un establecimiento."
                : "Las peticiones registradas aparecerán aquí."
            }
          />
        )}
        <div className="flex justify-between items-center p-4 border-t border-border text-xs text-muted-foreground">
          <span>{rows.length} solicitudes</span>
          <div className="flex gap-2">
            <Button
              variant="outline"
              size="icon"
              aria-label="Solicitudes anteriores"
              disabled={page === 0}
              onClick={() => setPage(page - 1)}
            >
              <ChevronLeft />
            </Button>
            <Button
              variant="outline"
              size="icon"
              aria-label="Solicitudes siguientes"
              disabled={(page + 1) * 10 >= rows.length}
              onClick={() => setPage(page + 1)}
            >
              <ChevronRight />
            </Button>
          </div>
        </div>
      </Section>
      {open && (
        <Dialog
          open
          onOpenChange={(value) => {
            if (!value && !busy) setOpen(false);
          }}
        >
          <DialogContent className="max-h-[90svh] overflow-y-auto">
            <DialogTitle>Nueva solicitud</DialogTitle>
            <DialogDescription>Petición de cambio para una placa asignada.</DialogDescription>
            <form onSubmit={submit} className="space-y-4">
              <label className="field-label">
                Placa
                <select required name="device_id" className="select-input">
                  <option value="">Seleccionar…</option>
                  {plates.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.physical_code ?? d.internal_code} ·{" "}
                      {data.businesses.find((b) => b.id === d.business_id)?.name}
                    </option>
                  ))}
                </select>
              </label>
              <label className="field-label">
                URL solicitada
                <Input
                  name="requested_url"
                  required
                  inputMode="url"
                  placeholder="https://tusitio.com"
                />
              </label>
              <label className="field-label">
                Persona solicitante (opcional)
                <Input name="requested_by" maxLength={150} />
              </label>
              <label className="field-label">
                Canal
                <select name="channel" className="select-input">
                  {requestChannels.map((value) => (
                    <option key={value} value={value}>
                      {channelLabels[value]}
                    </option>
                  ))}
                </select>
              </label>
              <label className="field-label">
                Notas
                <textarea
                  name="notes"
                  maxLength={2000}
                  className="select-input min-h-24 resize-y"
                />
              </label>
              {error && (
                <p role="alert" className="text-xs text-destructive break-words">
                  {error}
                </p>
              )}
              <div className="flex justify-end">
                <Button disabled={busy}>
                  {busy ? <Loader2 className="animate-spin" /> : <Plus />}Registrar solicitud
                </Button>
              </div>
            </form>
          </DialogContent>
        </Dialog>
      )}
      {apply && (
        <RecordEditor table="destinations" row={apply} data={data} onClose={() => setApply(null)} />
      )}
      {detail && (
        <Dialog
          open
          onOpenChange={(value) => {
            if (!value) setDetailId(null);
          }}
        >
          <DialogContent className="max-h-[85svh] overflow-y-auto">
            <DialogTitle>Solicitud · {detail.physical_code || "Placa"}</DialogTitle>
            <DialogDescription>
              {detail.business_name} · {detail.branch_name || "Sin sucursal"}
            </DialogDescription>
            <dl className="space-y-3 text-xs">
              {[
                ["Estado", requestStatusLabels[detail.status] ?? detail.status],
                ["URL anterior", detail.previous_url || "Sin destino"],
                ["URL solicitada", detail.requested_url],
                ["Solicitante", detail.requested_by || "No registrado"],
                [
                  "Canal",
                  channelLabels[detail.channel as keyof typeof channelLabels] ?? detail.channel,
                ],
                ["Registro", dateTimeLabel(detail.created_at)],
                ["Operador", detail.operator_name || "No registrado"],
                ["Finalización", dateTimeLabel(detail.applied_at)],
                ["Responsable final", detail.completed_operator_name || "—"],
                ["Notas", detail.notes || "—"],
              ].map(([label, value]) => (
                <div key={label} className="border-b border-border pb-2">
                  <dt className="text-muted-foreground mb-1">{label}</dt>
                  <dd className="break-words whitespace-pre-wrap">{value}</dd>
                </div>
              ))}
            </dl>
          </DialogContent>
        </Dialog>
      )}
      {cancelId && (
        <Dialog
          open
          onOpenChange={(value) => {
            if (!value && !busy) setCancelId(null);
          }}
        >
          <DialogContent>
            <DialogTitle>¿Cancelar solicitud?</DialogTitle>
            <DialogDescription>
              La petición se conservará en el historial y no se modificará el destino.
            </DialogDescription>
            {error && (
              <p role="alert" className="text-xs text-destructive">
                {error}
              </p>
            )}
            <div className="flex justify-end gap-2">
              <Button variant="outline" disabled={busy} onClick={() => setCancelId(null)}>
                Volver
              </Button>
              <Button variant="destructive" disabled={busy} onClick={confirmCancel}>
                {busy ? <Loader2 className="animate-spin" /> : <X />}Cancelar solicitud
              </Button>
            </div>
          </DialogContent>
        </Dialog>
      )}
    </>
  );
}
