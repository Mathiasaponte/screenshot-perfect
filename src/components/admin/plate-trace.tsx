import { Suspense, useState } from "react";
import { useSuspenseQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { ArrowRight, ChevronLeft, ChevronRight, History, Link2, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { getPlateTrace } from "@/lib/admin/admin.functions";
import { channelLabels, dateTimeLabel } from "@/lib/admin/operations";

type View = "assignments" | "destinations";
export function PlateTrace({
  deviceId,
  initialView = "assignments",
}: {
  deviceId: string;
  initialView?: View;
}) {
  const [view, setView] = useState<View>(initialView);
  const [page, setPage] = useState(0);
  return (
    <div className="space-y-4 pt-4">
      <div
        className="flex gap-2 border-b border-border pb-3"
        role="tablist"
        aria-label="Historial de la placa"
      >
        {(["assignments", "destinations"] as const).map((item) => (
          <Button
            key={item}
            role="tab"
            aria-selected={view === item}
            variant={view === item ? "secondary" : "ghost"}
            size="sm"
            onClick={() => {
              setView(item);
              setPage(0);
            }}
          >
            {item === "assignments" ? <History /> : <Link2 />}
            {item === "assignments" ? "Asignaciones" : "Destinos"}
          </Button>
        ))}
      </div>
      <Suspense
        fallback={
          <div className="flex items-center justify-center min-h-32">
            <Loader2
              className="animate-spin text-muted-foreground"
              aria-label="Cargando historial"
            />
          </div>
        }
      >
        <TraceRows deviceId={deviceId} view={view} page={page} setPage={setPage} />
      </Suspense>
    </div>
  );
}

function TraceRows({
  deviceId,
  view,
  page,
  setPage,
}: {
  deviceId: string;
  view: View;
  page: number;
  setPage: (page: number) => void;
}) {
  const fetch = useServerFn(getPlateTrace);
  const { data } = useSuspenseQuery({
    queryKey: ["plateTrace", deviceId, page],
    queryFn: () => fetch({ data: { device_id: deviceId, page } }),
  });
  const count = view === "assignments" ? data.assignmentCount : data.historyCount;
  return (
    <div role="tabpanel" className="space-y-4">
      {view === "assignments"
        ? data.assignments.map((a) => (
            <article key={a.id} className="border-b border-border pb-4 text-xs space-y-2">
              <div className="flex justify-between gap-3">
                <strong>{a.business_name}</strong>
                <span className={a.ended_at ? "text-muted-foreground" : "text-success"}>
                  {a.ended_at ? "Cerrada" : "Actual"}
                </span>
              </div>
              <p className="text-muted-foreground">
                {a.branch_name || "Sin sucursal"} ·{" "}
                <span className="font-mono">{a.physical_code || "Sin código físico"}</span>
              </p>
              <p>
                {a.source === "registro_inicial" ? "Registro inicial conocido" : "Asignación"}:{" "}
                {dateTimeLabel(a.started_at)} ·{" "}
                {a.assigned_operator_name || "Operador no registrado"}
              </p>
              {a.ended_at && (
                <p className="text-muted-foreground">
                  {a.end_reason === "devolucion"
                    ? "Devolución"
                    : a.end_reason === "baja"
                      ? "Baja definitiva"
                      : "Reasignación"}
                  : {dateTimeLabel(a.ended_at)} ·{" "}
                  {a.ended_operator_name || "Operador no registrado"}
                </p>
              )}
            </article>
          ))
        : data.history.map((h) => (
            <article key={h.id} className="border-b border-border pb-4 text-xs space-y-2">
              <div className="flex flex-wrap justify-between gap-2">
                <strong>{h.business_name || "Establecimiento no registrado"}</strong>
                <span className="font-mono text-primary">{h.physical_code || "—"}</span>
              </div>
              <p className="text-muted-foreground">
                {h.branch_name || "Sin sucursal registrada"} · {dateTimeLabel(h.created_at)}
              </p>
              <div className="flex items-start gap-2">
                <span className="text-muted-foreground break-all">
                  {h.previous_url || "Sin destino anterior"}
                </span>
                <ArrowRight size={13} className="shrink-0 mt-0.5" />
              </div>
              <p className="text-primary break-all">{h.new_url}</p>
              <p className="break-words">
                Operador: {h.operator_name || h.changed_by || "No registrado"}
              </p>
              <p className="text-muted-foreground">
                Solicitante: {h.requested_by || "No registrado"} ·{" "}
                {h.channel
                  ? (channelLabels[h.channel as keyof typeof channelLabels] ?? h.channel)
                  : "Canal no registrado"}
              </p>
              {h.notes && <p className="whitespace-pre-wrap break-words">{h.notes}</p>}
            </article>
          ))}
      {!count && (
        <p className="text-xs text-muted-foreground py-6">
          Sin {view === "assignments" ? "asignaciones" : "cambios de destino"} registrados.
        </p>
      )}
      <div className="flex items-center justify-between gap-3 text-xs text-muted-foreground">
        <span>
          {count
            ? `${page * 50 + 1}–${Math.min((page + 1) * 50, count)} de ${count}`
            : "0 registros"}
        </span>
        <div className="flex gap-2">
          <Button
            variant="outline"
            size="icon"
            aria-label="Historial anterior"
            disabled={page === 0}
            onClick={() => setPage(page - 1)}
          >
            <ChevronLeft />
          </Button>
          <Button
            variant="outline"
            size="icon"
            aria-label="Historial siguiente"
            disabled={(page + 1) * 50 >= count}
            onClick={() => setPage(page + 1)}
          >
            <ChevronRight />
          </Button>
        </div>
      </div>
    </div>
  );
}
