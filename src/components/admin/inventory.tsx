import { useState, Suspense, type FormEvent } from "react";
import { useSuspenseQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import {
  Package,
  Cpu,
  Wrench,
  CheckCircle2,
  ArrowLeftRight,
  Loader2,
  ShieldCheck,
  ChevronLeft,
  ChevronRight,
  History,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { workspaceOptions } from "@/lib/admin/query";
import { recordMovement } from "@/lib/admin/admin.functions";
import {
  allowedPlateMovements,
  movementLabels,
  movementTypes,
  plateDisplayState,
} from "@/lib/admin/rules";
import { inventoryFilters, inventoryMatches, type InventoryFilter } from "@/lib/admin/logistics";
import { canAdmin } from "@/lib/admin/permissions";
import { InventoryHistory, PlateReentryDialog } from "./inventory-history";
import { PageHeading, Stat, Section, Empty, Status, dateLabel } from "./common";
import { ContextActions, RecordActions, type RecordAction } from "./context-actions";
import { PlateTrace } from "./plate-trace";
type Movement = (typeof movementTypes)[number];
export function Inventory() {
  const { data } = useSuspenseQuery(workspaceOptions());
  const [open, setOpen] = useState(false);
  const [movementDevice, setMovementDevice] = useState("");
  const [historyDevice, setHistoryDevice] = useState("");
  const [reentry, setReentry] = useState<string | null>(null);
  const [filter, setFilter] = useState<InventoryFilter>("todos");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(0);
  const owner = canAdmin(data.roles.find((r) => r.user_id === data.userId)?.role, "reinstatePlate");
  const stock = data.devices.filter((d) => inventoryMatches(d, "disponible"));
  const rows = data.devices.filter(
    (d) =>
      inventoryMatches(d, filter) &&
      `${d.physical_code ?? ""} ${d.internal_code} ${data.businesses.find((b) => b.id === d.business_id)?.name ?? ""}`
        .toLowerCase()
        .includes(search.toLowerCase()),
  );
  const selected = data.devices.find((d) => d.id === reentry);
  const actionsFor = (d: (typeof data.devices)[number]): RecordAction[] => [
    { label: "Ver historial", icon: History, run: () => setHistoryDevice(d.id) },
    ...(!d.retired_at
      ? [
          {
            label: "Registrar movimiento",
            icon: ArrowLeftRight,
            run: () => {
              setMovementDevice(d.id);
              setOpen(true);
            },
          },
        ]
      : []),
    ...(owner && d.retired_at
      ? [{ label: "Autorizar reingreso", icon: ShieldCheck, run: () => setReentry(d.id) }]
      : []),
  ];
  return (
    <>
      <PageHeading title="Inventario" description="Existencias, estados e historial de placas.">
        <Button size="sm" onClick={() => setOpen(true)} disabled={!data.devices.length}>
          <ArrowLeftRight />
          Registrar movimiento
        </Button>
      </PageHeading>
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4 mb-6">
        <Stat
          label="Total de placas"
          value={data.devices.length}
          icon={<Package size={17} />}
          note="Códigos registrados y reservados"
        />
        <Stat
          label="Disponibles"
          value={stock.length}
          icon={<CheckCircle2 size={17} />}
          note="Recibidas y sin asignar"
        />
        <Stat
          label="Activas"
          value={data.devices.filter((d) => inventoryMatches(d, "activa")).length}
          icon={<Cpu size={17} />}
          note="En operación"
        />
        <Stat
          label="En mantenimiento"
          value={data.devices.filter((d) => inventoryMatches(d, "mantenimiento")).length}
          icon={<Wrench size={17} />}
          note="Pendientes de revisión"
        />
      </div>
      <div className="flex flex-wrap gap-3 mb-4">
        <Input
          className="sm:max-w-64"
          aria-label="Buscar placa de inventario"
          placeholder="Buscar placa o establecimiento"
          value={search}
          onChange={(e) => {
            setSearch(e.target.value);
            setPage(0);
          }}
        />
        <select
          aria-label="Estado del inventario"
          className="select-input sm:!w-auto"
          value={filter}
          onChange={(e) => {
            setFilter(e.target.value as InventoryFilter);
            setPage(0);
          }}
        >
          {Object.entries(inventoryFilters).map(([key, label]) => (
            <option key={key} value={key}>
              {label} (
              {data.devices.filter((d) => inventoryMatches(d, key as InventoryFilter)).length})
            </option>
          ))}
        </select>
      </div>
      <Section
        title={inventoryFilters[filter]}
        action={<span className="text-[10px] text-muted-foreground">{rows.length} placas</span>}
      >
        {rows.length ? (
          <div className="overflow-x-auto">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Placa</th>
                  <th>Hardware</th>
                  <th>Estado</th>
                  <th>Establecimiento</th>
                  <th>Último movimiento</th>
                  <th>Recepción</th>
                  <th>Acciones</th>
                </tr>
              </thead>
              <tbody>
                {rows.slice(page * 50, (page + 1) * 50).map((d) => (
                  <ContextActions key={d.id} actions={actionsFor(d)}>
                    <tr>
                      <td className="font-mono text-primary">
                        {d.physical_code ?? d.internal_code}
                      </td>
                      <td>{d.device_type}</td>
                      <td>
                        <Status
                          status={plateDisplayState(
                            d,
                            data.destinations.some((x) => x.device_id === d.id && x.is_active),
                          )}
                        />
                      </td>
                      <td>
                        {data.businesses.find((b) => b.id === d.business_id)?.name ?? "Sin asignar"}
                      </td>
                      <td>
                        {d.last_movement
                          ? (movementLabels[d.last_movement as Movement] ?? d.last_movement)
                          : "—"}
                      </td>
                      <td className="text-muted-foreground">{dateLabel(d.received_at)}</td>
                      <td>
                        <RecordActions
                          actions={actionsFor(d)}
                          label={`Acciones de ${d.physical_code ?? d.internal_code}`}
                        />
                        {owner && d.retired_at && (
                          <Button variant="outline" size="sm" onClick={() => setReentry(d.id)}>
                            <ShieldCheck />
                            Autorizar reingreso
                          </Button>
                        )}
                      </td>
                    </tr>
                  </ContextActions>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <Empty
            title="Sin placas en esta selección"
            description="No hay registros que coincidan con los filtros."
          />
        )}
        <div className="flex items-center justify-between gap-3 p-4 text-xs text-muted-foreground">
          <span>
            {rows.length
              ? `${page * 50 + 1}–${Math.min((page + 1) * 50, rows.length)} de ${rows.length}`
              : "0 placas"}
          </span>
          <div className="flex gap-2">
            <Button
              variant="outline"
              size="icon"
              aria-label="Placas anteriores"
              disabled={!page}
              onClick={() => setPage(page - 1)}
            >
              <ChevronLeft />
            </Button>
            <Button
              variant="outline"
              size="icon"
              aria-label="Placas siguientes"
              disabled={(page + 1) * 50 >= rows.length}
              onClick={() => setPage(page + 1)}
            >
              <ChevronRight />
            </Button>
          </div>
        </div>
      </Section>
      <div className="h-6" />
      <Suspense
        fallback={
          <div className="min-h-32 flex items-center justify-center">
            <Loader2
              className="animate-spin text-muted-foreground"
              aria-label="Cargando movimientos"
            />
          </div>
        }
      >
        <InventoryHistory workspace={data} />
      </Suspense>
      {open && (
        <MovementDialog
          initialDeviceId={movementDevice}
          onClose={() => {
            setOpen(false);
            setMovementDevice("");
          }}
        />
      )}{" "}
      {historyDevice && (
        <Dialog
          open
          onOpenChange={(value) => {
            if (!value) setHistoryDevice("");
          }}
        >
          <DialogContent className="max-w-3xl max-h-[85svh] overflow-y-auto">
            <DialogTitle>Historial de placa</DialogTitle>
            <DialogDescription>
              {data.devices.find((d) => d.id === historyDevice)?.physical_code}
            </DialogDescription>
            <PlateTrace deviceId={historyDevice} />
          </DialogContent>
        </Dialog>
      )}
      {owner && selected && (
        <PlateReentryDialog device={selected} onClose={() => setReentry(null)} />
      )}
    </>
  );
}
function MovementDialog({
  onClose,
  initialDeviceId = "",
}: {
  onClose: () => void;
  initialDeviceId?: string;
}) {
  const { data } = useSuspenseQuery(workspaceOptions());
  const qc = useQueryClient();
  const save = useServerFn(recordMovement);
  const [deviceId, setDeviceId] = useState(initialDeviceId || data.devices[0]?.id || "");
  const device = data.devices.find((d) => d.id === deviceId);
  const hasDestination = device
    ? data.destinations.some((d) => d.device_id === device.id && d.is_active)
    : false;
  const options = device
    ? allowedPlateMovements(
        device.status,
        Boolean(device.business_id),
        Boolean(device.retired_at),
        hasDestination,
      )
    : [];
  const availableOptions =
    device && !device.received_at && !device.retired_at
      ? (["entrada", "salida"] as Movement[])
      : options;
  const [movement, setMovement] = useState<Movement | "">("");
  const current = availableOptions.includes(movement as Movement)
    ? (movement as Movement)
    : availableOptions[0];
  const [businessId, setBusinessId] = useState("");
  const [branchId, setBranchId] = useState("");
  const [notes, setNotes] = useState("");
  const [retire, setRetire] = useState(false);
  const [error, setError] = useState("");
  const needsPlace =
    current === "asignacion" || (current === "instalacion" && !device?.business_id);
  const m = useMutation({
    mutationFn: save,
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: ["workspace"] });
      await qc.invalidateQueries({ queryKey: ["plateTrace"] });
      await qc.invalidateQueries({ queryKey: ["inventoryHistory"] });
      toast.success("Movimiento registrado");
      onClose();
    },
    onError: (e) =>
      setError(e instanceof Error ? e.message : "No se pudo registrar el movimiento."),
  });
  const submit = (e: FormEvent) => {
    e.preventDefault();
    setError("");
    if (!device || !current) return;
    if (needsPlace && !businessId) {
      setError("Selecciona un establecimiento.");
      return;
    }
    m.mutate({
      data: {
        device_id: device.id,
        movement: current,
        business_id: needsPlace ? businessId : null,
        branch_id: needsPlace && branchId ? branchId : null,
        notes,
        retire: current === "salida" ? retire : true,
      },
    });
  };
  return (
    <Dialog
      open
      onOpenChange={(o) => {
        if (!o && !m.isPending) onClose();
      }}
    >
      <DialogContent>
        <DialogTitle>Registrar movimiento</DialogTitle>
        <DialogDescription>Estado actual: {device?.status ?? "—"}</DialogDescription>
        <form onSubmit={submit} className="space-y-4">
          <label className="field-label">
            Placa
            <select
              className="select-input"
              value={deviceId}
              onChange={(e) => setDeviceId(e.target.value)}
            >
              {data.devices.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.physical_code ?? d.internal_code} · {d.status}
                  {d.retired_at ? " (baja)" : ""}
                </option>
              ))}
            </select>
          </label>
          <label className="field-label">
            Movimiento
            <select
              className="select-input"
              value={current ?? ""}
              onChange={(e) => setMovement(e.target.value as Movement)}
              disabled={!availableOptions.length}
            >
              {availableOptions.map((o) => (
                <option key={o} value={o}>
                  {movementLabels[o]}
                </option>
              ))}
            </select>
          </label>
          {!availableOptions.length && (
            <p className="text-xs text-muted-foreground">
              No hay movimientos disponibles. Configura un destino o revisa si la placa está dada de
              baja.
            </p>
          )}
          {needsPlace && (
            <>
              <label className="field-label">
                Establecimiento
                <select
                  className="select-input"
                  value={businessId}
                  onChange={(e) => {
                    setBusinessId(e.target.value);
                    setBranchId("");
                  }}
                >
                  <option value="">Seleccionar…</option>
                  {data.businesses
                    .filter((b) => b.status === "activo")
                    .map((b) => (
                      <option key={b.id} value={b.id}>
                        {b.name}
                      </option>
                    ))}
                </select>
              </label>
              <label className="field-label">
                Sucursal (opcional)
                <select
                  className="select-input"
                  value={branchId}
                  onChange={(e) => setBranchId(e.target.value)}
                  disabled={!businessId}
                >
                  <option value="">Sin sucursal</option>
                  {data.branches
                    .filter((b) => b.business_id === businessId)
                    .map((b) => (
                      <option key={b.id} value={b.id}>
                        {b.name}
                      </option>
                    ))}
                </select>
              </label>
            </>
          )}
          {current === "salida" && (
            <label className="flex items-start gap-3 text-xs">
              <input
                type="checkbox"
                className="mt-1"
                checked={retire}
                onChange={(e) => setRetire(e.target.checked)}
              />
              <span>
                <strong>Baja definitiva</strong>
                <span className="block text-muted-foreground mt-1">
                  Déjalo desmarcado para una inactivación temporal.
                </span>
              </span>
            </label>
          )}
          <label className="field-label">
            Motivo
            <Input
              required
              minLength={1}
              value={notes}
              maxLength={500}
              onChange={(e) => setNotes(e.target.value)}
            />
          </label>
          {error && (
            <p role="alert" className="text-destructive text-xs">
              {error}
            </p>
          )}
          <div className="flex justify-end">
            <Button disabled={m.isPending || !current}>
              {m.isPending ? <Loader2 className="animate-spin" /> : <ArrowLeftRight />}Registrar
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
