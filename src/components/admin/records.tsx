import { useEffect, useState } from "react";
import { useSuspenseQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import {
  Search,
  Plus,
  Pencil,
  Eye,
  QrCode,
  Power,
  History,
  ChevronLeft,
  ChevronRight,
  Filter,
  Ban,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { workspaceOptions } from "@/lib/admin/query";
import {
  devicePermanentUrl,
  mutationSchema,
  needsInstallation,
  plateDisplayState,
  type EditableTable,
} from "@/lib/admin/rules";
import { recordMovement } from "@/lib/admin/admin.functions";
import { RecordEditor, tableLabels, type RecordRow } from "./record-editor";
import { QrDialog } from "./qr-dialog";
import { PlateTrace } from "./plate-trace";
import { Empty, PageHeading, Section, Status, dateLabel, ExternalUrl } from "./common";
import { ContextActions, RecordActions, type RecordAction } from "./context-actions";
const titles = {
  businesses: "Establecimientos",
  branches: "Sucursales",
  devices: "Placas",
  destinations: "Destinos",
};
const descriptions = {
  businesses: "Administra los negocios que forman parte de tu red.",
  branches: "Organiza las ubicaciones de cada establecimiento.",
  devices: "Administra códigos físicos, asignaciones, enlaces permanentes y estado operativo.",
  destinations: "Gestiona los destinos sin cambiar el enlace permanente.",
};
export function Records({
  table,
  createInitially = false,
}: {
  table: EditableTable;
  createInitially?: boolean;
}) {
  const { data } = useSuspenseQuery(workspaceOptions());
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("todos");
  const [page, setPage] = useState(0);
  const [editor, setEditor] = useState<{ row: RecordRow | null } | null>(
    createInitially ? { row: null } : null,
  );
  const [detail, setDetail] = useState<RecordRow | null>(null);
  const [qr, setQr] = useState<{
    code: string;
    publicCode: string;
    physicalCode: string | null;
  } | null>(null);
  const [deactivate, setDeactivate] = useState<{ row: RecordRow; retire: boolean } | null>(null);
  const [busy, setBusy] = useState(false);
  const move = useServerFn(recordMovement);
  const queryClient = useQueryClient();
  useEffect(() => {
    if (createInitially) setEditor({ row: null });
  }, [createInitially]);
  const rows = data[table] as RecordRow[];
  const businessName = (id: unknown) =>
    data.businesses.find((b) => b.id === id)?.name ?? "Sin asignar";
  const branchName = (id: unknown) => data.branches.find((b) => b.id === id)?.name ?? "Sin asignar";
  const deviceName = (id: unknown) => {
    const device = data.devices.find((b) => b.id === id);
    return device?.physical_code ?? device?.internal_code ?? "—";
  };
  const hasDestination = (id: unknown) =>
    data.destinations.some((d) => d.device_id === id && d.is_active);
  const rowStatus = (row: RecordRow) =>
    table === "devices"
      ? plateDisplayState(
          {
            status: String(row["status"]),
            received_at: row["received_at"] as string | null,
            retired_at: row["retired_at"] as string | null,
          },
          hasDestination(row["id"]),
        )
      : String(row["status"]);
  const filtered = rows
    .filter(
      (r) =>
        (status === "todos" || rowStatus(r) === status) &&
        [
          ...Object.values(r),
          businessName(r["business_id"]),
          branchName(r["branch_id"]),
          deviceName(r["device_id"]),
        ]
          .join(" ")
          .toLowerCase()
          .includes(search.toLowerCase()),
    )
    .sort((a, b) =>
      String(b["created_at"] ?? b["updated_at"]).localeCompare(
        String(a["created_at"] ?? a["updated_at"]),
      ),
    );
  const visible = filtered.slice(page * 10, page * 10 + 10);
  const maxPage = Math.max(0, Math.ceil(filtered.length / 10) - 1);
  const headings =
    table === "businesses"
      ? ["Establecimiento", "Categoría", "Contacto", "Estado", "Registro"]
      : table === "branches"
        ? ["Sucursal", "Establecimiento", "Ciudad", "Dirección", "Estado"]
        : table === "devices"
          ? ["Placa", "Negocio / sucursal", "Lote", "URL permanente", "Estado", "Destino"]
          : ["Placa", "Destino actual", "Tipo de destino", "Actualización"];
  const actionsFor = (row: RecordRow): RecordAction[] => [
    {
      label: table === "destinations" ? "Ver historial" : "Consultar registro",
      icon: Eye,
      run: () => setDetail(row),
    },
    { label: "Editar registro", icon: Pencil, run: () => setEditor({ row }) },
    ...(table === "devices"
      ? [
          {
            label: "Generar QR",
            icon: QrCode,
            run: () =>
              setQr({
                code: String(row["physical_code"] ?? row["internal_code"]),
                publicCode: String(row["public_code"]),
                physicalCode: row["physical_code"] as string | null,
              }),
          },
          ...(!row["retired_at"] && row["status"] !== "desactivado"
            ? [
                {
                  label: "Inactivar placa",
                  icon: Power,
                  run: () => setDeactivate({ row, retire: false }),
                  destructive: true,
                },
              ]
            : []),
          ...(!row["retired_at"]
            ? [
                {
                  label: "Dar placa de baja",
                  icon: Ban,
                  run: () => setDeactivate({ row, retire: true }),
                  destructive: true,
                },
              ]
            : []),
        ]
      : []),
  ];
  async function confirmDeactivate() {
    if (!deactivate) return;
    setBusy(true);
    try {
      await move({
        data: {
          device_id: String(deactivate.row["id"]),
          movement: "salida",
          business_id: null,
          branch_id: null,
          notes: deactivate.retire
            ? "Baja definitiva desde Placas"
            : "Inactivación temporal desde Placas",
          retire: deactivate.retire,
        },
      });
      await queryClient.invalidateQueries({ queryKey: ["workspace"] });
      await queryClient.invalidateQueries({ queryKey: ["plateTrace"] });
      setDeactivate(null);
      toast.success(
        deactivate.retire
          ? "Placa dada de baja. El código nunca se reutilizará."
          : "Placa inactivada. Su configuración se conservó.",
      );
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "No se pudo cambiar el estado");
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      <PageHeading title={titles[table]} description={descriptions[table]}>
        <Button
          onClick={() => setEditor({ row: null })}
          disabled={
            (table === "branches" && !data.businesses.length) ||
            (table === "destinations" && !data.devices.length)
          }
        >
          <Plus />
          {table === "branches"
            ? "Nueva sucursal"
            : table === "devices"
              ? "Nueva placa"
              : `Nuevo ${tableLabels[table]}`}
        </Button>
      </PageHeading>
      <Section
        title={`${titles[table]} ${table === "branches" || table === "devices" ? "registradas" : "registrados"}`}
        action={<span className="text-[10px] text-muted-foreground">{rows.length} registros</span>}
      >
        <div className="flex flex-wrap items-center gap-3 p-5 border-b border-border">
          <div className="relative flex-1 max-w-sm min-w-[150px]">
            <Search size={15} className="absolute left-3 top-2.5 text-muted-foreground" />
            <Input
              aria-label="Buscar registros"
              placeholder={`Buscar ${titles[table].toLowerCase()}...`}
              className="pl-9 text-xs"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(0);
              }}
            />
          </div>
          {table !== "destinations" && (
            <div className="flex items-center gap-2">
              <Filter size={14} className="text-muted-foreground" />
              <select
                aria-label="Filtrar por estado"
                className="select-input !w-auto"
                value={status}
                onChange={(e) => {
                  setStatus(e.target.value);
                  setPage(0);
                }}
              >
                <option value="todos">Todos los estados</option>
                {(table === "devices"
                  ? ["disponible", "pendiente", "activa", "inactiva", "baja", "mantenimiento"]
                  : ["activo", "inactivo"]
                ).map((v) => (
                  <option value={v} key={v}>
                    {v.charAt(0).toUpperCase() + v.slice(1)}
                  </option>
                ))}
              </select>
            </div>
          )}
        </div>
        {visible.length ? (
          <div className="overflow-x-auto">
            <table className="data-table">
              <thead>
                <tr>
                  {headings.map((h) => (
                    <th key={h}>{h}</th>
                  ))}
                  <th className="text-right">Acciones</th>
                </tr>
              </thead>
              <tbody>
                {visible.map((row) => (
                  <ContextActions key={String(row["id"])} actions={actionsFor(row)}>
                    <tr>
                      {table === "businesses" ? (
                        <>
                          <td>
                            <p className="font-medium">{row["name"]}</p>
                            <p className="text-[10px] text-muted-foreground mt-1">
                              {row["email"] || "Sin correo"}
                            </p>
                          </td>
                          <td className="text-muted-foreground">{row["category"] || "—"}</td>
                          <td>
                            <p>{row["contact_name"] || "—"}</p>
                            <p className="text-[10px] text-muted-foreground mt-1">
                              {row["phone"] || "—"}
                            </p>
                          </td>
                          <td>
                            <Status status={String(row["status"])} />
                          </td>
                          <td className="text-muted-foreground">
                            {dateLabel(String(row["created_at"]))}
                          </td>
                        </>
                      ) : table === "branches" ? (
                        <>
                          <td className="font-medium">{row["name"]}</td>
                          <td>{businessName(row["business_id"])}</td>
                          <td className="text-muted-foreground">{row["city"] || "—"}</td>
                          <td className="max-w-52 truncate text-muted-foreground">
                            {row["address"] || "—"}
                          </td>
                          <td>
                            <Status status={String(row["status"])} />
                          </td>
                        </>
                      ) : table === "devices" ? (
                        <>
                          <td>
                            <p className="font-mono text-primary font-medium">
                              {String(row["physical_code"] ?? row["internal_code"])}
                            </p>
                            <p className="text-[9px] text-muted-foreground mt-1">
                              {String(row["internal_code"])} ·{" "}
                              {dateLabel(String(row["created_at"]))}
                            </p>
                          </td>
                          <td>
                            <p>{businessName(row["business_id"])}</p>
                            <p className="text-[10px] text-muted-foreground mt-1">
                              {branchName(row["branch_id"])}
                            </p>
                          </td>
                          <td className="text-muted-foreground">
                            {data.lots.find((l) => l.id === row["lot_id"])?.code ?? "Individual"}
                          </td>
                          <td className="max-w-56">
                            <span
                              className="block truncate font-mono text-[10px] text-muted-foreground"
                              title={devicePermanentUrl({
                                physical_code: row["physical_code"] as string | null,
                                public_code: String(row["public_code"]),
                              })}
                            >
                              {devicePermanentUrl({
                                physical_code: row["physical_code"] as string | null,
                                public_code: String(row["public_code"]),
                              })}
                            </span>
                            <span className="text-[9px] text-muted-foreground">
                              Activación: {dateLabel(row["installed_at"] as string | null)}
                            </span>
                            <span className="block text-[9px] text-muted-foreground">
                              Recepción: {dateLabel(row["received_at"] as string | null)}
                            </span>
                          </td>
                          <td>
                            <Status status={rowStatus(row)} />
                          </td>
                          <td>
                            {(() => {
                              const d = data.destinations.find((d) => d.device_id === row["id"]);
                              return d ? (
                                <>
                                  <ExternalUrl url={d.destination_url} />
                                  {needsInstallation(String(row["status"]), true) && (
                                    <p className="text-[10px] text-warning mt-1">
                                      Falta registrar Instalación para activar el enlace
                                    </p>
                                  )}
                                </>
                              ) : (
                                <span className="text-muted-foreground text-[10px]">
                                  Sin destino
                                </span>
                              );
                            })()}
                          </td>
                        </>
                      ) : (
                        <>
                          <td className="font-mono text-primary">{deviceName(row["device_id"])}</td>
                          <td>
                            <ExternalUrl url={String(row["destination_url"])} />
                          </td>
                          <td className="text-muted-foreground">{row["destination_type"]}</td>
                          <td className="text-muted-foreground">
                            {dateLabel(String(row["updated_at"]))}
                          </td>
                        </>
                      )}
                      <td>
                        <div className="flex justify-end gap-1">
                          <RecordActions actions={actionsFor(row)} />
                          <Button
                            variant="ghost"
                            size="icon"
                            title={
                              table === "destinations" ? "Ver historial" : "Consultar registro"
                            }
                            aria-label={
                              table === "destinations" ? "Ver historial" : "Consultar registro"
                            }
                            onClick={() => setDetail(row)}
                          >
                            {table === "destinations" ? <History /> : <Eye />}
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            title="Editar registro"
                            aria-label="Editar registro"
                            onClick={() => setEditor({ row })}
                          >
                            <Pencil />
                          </Button>
                          {table === "devices" && (
                            <>
                              <Button
                                variant="ghost"
                                size="icon"
                                title="Generar QR"
                                aria-label="Generar QR"
                                onClick={() =>
                                  setQr({
                                    code: String(row["physical_code"] ?? row["internal_code"]),
                                    publicCode: String(row["public_code"]),
                                    physicalCode: row["physical_code"] as string | null,
                                  })
                                }
                              >
                                <QrCode />
                              </Button>
                              <Button
                                variant="ghost"
                                size="icon"
                                title="Inactivar placa temporalmente"
                                aria-label="Inactivar placa"
                                disabled={
                                  row["status"] === "desactivado" || Boolean(row["retired_at"])
                                }
                                onClick={() => setDeactivate({ row, retire: false })}
                              >
                                <Power />
                              </Button>
                              <Button
                                variant="ghost"
                                size="icon"
                                title="Dar placa de baja definitiva"
                                aria-label="Dar placa de baja"
                                disabled={Boolean(row["retired_at"])}
                                onClick={() => setDeactivate({ row, retire: true })}
                              >
                                <Ban />
                              </Button>
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  </ContextActions>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <Empty
            title={rows.length ? "Sin coincidencias" : `Aún no hay ${titles[table].toLowerCase()}`}
            description={
              table === "branches" && !data.businesses.length
                ? "Primero registra un establecimiento."
                : table === "destinations" && !data.devices.length
                  ? "Primero registra una placa."
                  : "Los registros guardados aparecerán aquí."
            }
          />
        )}
        <div className="px-5 py-4 border-t border-border flex items-center justify-between gap-2">
          <span className="text-[10px] text-muted-foreground">
            {filtered.length
              ? `${page * 10 + 1}–${Math.min(page * 10 + 10, filtered.length)} de ${filtered.length}`
              : "0 registros"}
          </span>
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="icon"
              aria-label="Página anterior"
              disabled={page === 0}
              onClick={() => setPage((p) => p - 1)}
            >
              <ChevronLeft />
            </Button>
            <span className="text-[10px] text-muted-foreground">
              {page + 1} / {maxPage + 1}
            </span>
            <Button
              variant="outline"
              size="icon"
              aria-label="Página siguiente"
              disabled={page >= maxPage}
              onClick={() => setPage((p) => p + 1)}
            >
              <ChevronRight />
            </Button>
          </div>
        </div>
      </Section>
      {editor && (
        <RecordEditor table={table} row={editor.row} data={data} onClose={() => setEditor(null)} />
      )}
      {qr && <QrDialog {...qr} onClose={() => setQr(null)} />}
      {detail && (
        <Dialog
          open
          onOpenChange={(open) => {
            if (!open) setDetail(null);
          }}
        >
          <DialogContent className="max-h-[85svh] overflow-y-auto max-w-2xl">
            <DialogTitle>
              {table === "destinations"
                ? "Historial de destinos"
                : String(detail["physical_code"] ?? detail["name"] ?? detail["internal_code"])}
            </DialogTitle>
            <DialogDescription>
              {table === "destinations" ? deviceName(detail["device_id"]) : "Detalle del registro"}
            </DialogDescription>
            {table === "destinations" ? (
              <PlateTrace deviceId={String(detail["device_id"])} initialView="destinations" />
            ) : (
              <>
                <dl className="space-y-3">
                  {Object.entries(detail)
                    .filter(
                      ([key]) =>
                        !["id", "public_code", "business_id", "branch_id", "lot_id"].includes(key),
                    )
                    .map(([key, v]) => (
                      <div
                        key={key}
                        className="flex gap-3 justify-between border-b border-border py-2"
                      >
                        <dt className="text-xs text-muted-foreground">
                          {{
                            name: "Nombre",
                            category: "Categoría",
                            contact_name: "Contacto",
                            email: "Correo",
                            phone: "Teléfono",
                            status: "Estado interno",
                            created_at: "Registro",
                            received_at: "Recepción física",
                            retired_at: "Baja definitiva",
                            address: "Dirección",
                            city: "Ciudad",
                            state: "Estado / provincia",
                            postal_code: "Código postal",
                            latitude: "Latitud",
                            longitude: "Longitud",
                            internal_code: "Identificador interno",
                            physical_code: "Código físico",
                            device_type: "Hardware",
                            installation_location: "Ubicación",
                            installed_at: "Activación",
                            notes: "Notas",
                          }[key] ?? key}
                        </dt>
                        <dd className="text-xs break-all text-right">{String(v ?? "—")}</dd>
                      </div>
                    ))}
                  {table === "devices" && (
                    <>
                      <div>
                        <dt className="text-xs text-muted-foreground mb-2">
                          Enlace físico permanente
                        </dt>
                        <dd className="text-xs font-mono break-all">
                          {devicePermanentUrl({
                            physical_code: detail["physical_code"] as string | null,
                            public_code: String(detail["public_code"]),
                          })}
                        </dd>
                      </div>
                      <div className="flex justify-between gap-3">
                        <dt className="text-xs text-muted-foreground">Accesos registrados</dt>
                        <dd className="text-xs">
                          {data.activity.devices.find((a) => a.device_id === detail["id"])?.total ??
                            0}
                        </dd>
                      </div>
                      <div className="flex justify-between gap-3">
                        <dt className="text-xs text-muted-foreground">Último acceso</dt>
                        <dd className="text-xs">
                          {dateLabel(
                            data.activity.devices.find((a) => a.device_id === detail["id"])?.last ??
                              null,
                          )}
                        </dd>
                      </div>
                    </>
                  )}
                </dl>
                {table === "devices" && <PlateTrace deviceId={String(detail["id"])} />}
              </>
            )}
          </DialogContent>
        </Dialog>
      )}
      {deactivate && (
        <Dialog
          open
          onOpenChange={(open) => {
            if (!open && !busy) setDeactivate(null);
          }}
        >
          <DialogContent>
            <DialogTitle>
              {deactivate.retire ? "¿Dar de baja definitivamente" : "¿Inactivar"}{" "}
              {String(deactivate.row["physical_code"] ?? deactivate.row["internal_code"])}?
            </DialogTitle>
            <DialogDescription>
              {deactivate.retire
                ? "La placa quedará retirada y no podrá reactivarse. Su código nunca se reutilizará; destinos e historial se conservan."
                : "La placa dejará de redirigir temporalmente. Podrás reactivarla desde Inventario sin cambiar su URL."}
            </DialogDescription>
            <div className="flex justify-end gap-2">
              <Button variant="outline" disabled={busy} onClick={() => setDeactivate(null)}>
                Cancelar
              </Button>
              <Button variant="destructive" disabled={busy} onClick={confirmDeactivate}>
                {deactivate.retire ? "Dar de baja" : "Inactivar"}
              </Button>
            </div>
          </DialogContent>
        </Dialog>
      )}
    </>
  );
}
