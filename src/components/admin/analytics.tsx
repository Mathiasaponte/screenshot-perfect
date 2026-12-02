import { Suspense, useState, type FormEvent } from "react";
import { useSuspenseQuery } from "@tanstack/react-query";
import {
  ArrowUpRight,
  Cpu,
  Activity,
  Loader2,
  Filter,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { workspaceOptions, analyticsOptions } from "@/lib/admin/query";
import {
  analyticsFiltersSchema,
  defaultAnalyticsRange,
  type AnalyticsFilters,
} from "@/lib/admin/logistics";
import { dateTimeLabel } from "@/lib/admin/operations";
import { PageHeading, Stat, Section, Empty } from "./common";
import { ActivityChart } from "./overview";

export function Analytics() {
  const { data: workspace } = useSuspenseQuery(workspaceOptions());
  const [filters, setFilters] = useState(defaultAnalyticsRange);
  const [from, setFrom] = useState(filters.from);
  const [to, setTo] = useState(filters.to);
  const [business, setBusiness] = useState("");
  const [error, setError] = useState("");
  function submit(e: FormEvent) {
    e.preventDefault();
    const parsed = analyticsFiltersSchema.safeParse({ from, to, business_id: business || null });
    if (!parsed.success) {
      setError("Revisa el rango de fechas.");
      return;
    }
    setError("");
    setFilters(parsed.data);
  }
  return (
    <>
      <PageHeading
        title="Analytics"
        description="Actividad registrada de placas y establecimientos."
      />
      <form onSubmit={submit} className="flex flex-wrap items-end gap-3 mb-6">
        <label className="field-label flex-1 sm:flex-none">
          Desde (UTC)
          <Input type="date" required value={from} onChange={(e) => setFrom(e.target.value)} />
        </label>
        <label className="field-label flex-1 sm:flex-none">
          Hasta (UTC)
          <Input
            type="date"
            required
            min={from}
            value={to}
            onChange={(e) => setTo(e.target.value)}
          />
        </label>
        <label className="field-label w-full sm:w-auto sm:min-w-48">
          Establecimiento
          <select
            aria-label="Establecimiento de Analytics"
            className="select-input"
            value={business}
            onChange={(e) => setBusiness(e.target.value)}
          >
            <option value="">Todos</option>
            {workspace.businesses.map((b) => (
              <option key={b.id} value={b.id}>
                {b.name}
              </option>
            ))}
          </select>
        </label>
        <Button>
          <Filter />
          Aplicar filtros
        </Button>
        {error && (
          <p role="alert" className="text-xs text-destructive">
            {error}
          </p>
        )}
      </form>
      <Suspense
        fallback={
          <div className="min-h-64 flex items-center justify-center">
            <Loader2
              className="animate-spin text-muted-foreground"
              aria-label="Cargando Analytics"
            />
          </div>
        }
      >
        <AnalyticsResults filters={filters} />
      </Suspense>
    </>
  );
}
function CountTable({
  title,
  rows,
}: {
  title: string;
  rows: { id: string | null; name: string; total: number }[];
}) {
  return (
    <Section title={title}>
      {rows.length ? (
        <div className="overflow-x-auto">
          <table className="data-table">
            <thead>
              <tr>
                <th>{title.replace("Accesos por ", "")}</th>
                <th className="text-right">Accesos</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.id ?? "unregistered"}>
                  <td>{r.name}</td>
                  <td className="text-right font-mono">{r.total.toLocaleString("es-MX")}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <Empty
          title="Sin accesos en el periodo"
          description="No hay actividad registrada para esta selección."
        />
      )}
    </Section>
  );
}
function AnalyticsResults({ filters }: { filters: AnalyticsFilters }) {
  const { data } = useSuspenseQuery(analyticsOptions(filters));
  const [granularity, setGranularity] = useState<"daily" | "weekly" | "monthly">("daily");
  const [onlyZero, setOnlyZero] = useState(false);
  const [page, setPage] = useState(0);
  const rows = data.by_device.filter((d) => !onlyZero || d.total === 0);
  const safePage = Math.min(page, Math.max(0, Math.ceil(rows.length / 50) - 1));
  return (
    <>
      <div className="grid sm:grid-cols-2 xl:grid-cols-4 gap-4 mb-6">
        <Stat
          label="Total de accesos"
          value={data.total}
          icon={<ArrowUpRight size={17} />}
          note="Historial del establecimiento seleccionado"
        />
        <Stat
          label="Accesos del periodo"
          value={data.period}
          icon={<Activity size={17} />}
          note={`${filters.from} — ${filters.to}`}
        />
        <Stat
          label="Placas sin actividad"
          value={data.no_activity}
          icon={<Cpu size={17} />}
          note="Sin accesos en el periodo"
        />
        <div className="stat-card">
          <div className="text-xs text-muted-foreground mb-4">Última actividad registrada</div>
          <div className="text-sm font-medium">{dateTimeLabel(data.latest)}</div>
        </div>
      </div>
      <div className="mb-6">
        <Section
          title="Evolución de actividad"
          action={
            <div className="flex gap-1">
              {(
                [
                  ["daily", "Día"],
                  ["weekly", "Semana"],
                  ["monthly", "Mes"],
                ] as const
              ).map(([key, label]) => (
                <Button
                  key={key}
                  variant={granularity === key ? "default" : "outline"}
                  size="sm"
                  aria-pressed={granularity === key}
                  onClick={() => setGranularity(key)}
                >
                  {label}
                </Button>
              ))}
            </div>
          }
        >
          <ActivityChart daily={data[granularity]} />
          <div className="max-h-48 overflow-y-auto overflow-x-auto">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Periodo</th>
                  <th className="text-right">Accesos</th>
                </tr>
              </thead>
              <tbody>
                {data[granularity].map((d) => (
                  <tr key={d.day}>
                    <td>{d.day}</td>
                    <td className="font-mono text-right">{d.total}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Section>
      </div>
      <div className="mb-6">
        <Section
          title="Accesos por placa"
          action={
            <label className="flex items-center gap-2 text-xs">
              <input
                type="checkbox"
                checked={onlyZero}
                onChange={(e) => {
                  setOnlyZero(e.target.checked);
                  setPage(0);
                }}
              />
              Solo sin actividad
            </label>
          }
        >
          {rows.length ? (
            <div className="overflow-x-auto">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Placa</th>
                    <th>Último acceso registrado</th>
                    <th className="text-right">Accesos del periodo</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.slice(safePage * 50, (safePage + 1) * 50).map((d) => (
                    <tr key={d.device_id}>
                      <td className="font-mono text-primary">{d.code}</td>
                      <td className="text-muted-foreground">{dateTimeLabel(d.last)}</td>
                      <td className="font-mono text-right">{d.total.toLocaleString("es-MX")}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <Empty
              title="Sin placas en esta selección"
              description="No hay placas que coincidan con los filtros."
            />
          )}
          <div className="flex items-center justify-between p-4 text-xs text-muted-foreground">
            <span>{rows.length} placas</span>
            <div className="flex gap-2">
              <Button
                variant="outline"
                size="icon"
                aria-label="Actividad de placas anteriores"
                disabled={!safePage}
                onClick={() => setPage(safePage - 1)}
              >
                <ChevronLeft />
              </Button>
              <Button
                variant="outline"
                size="icon"
                aria-label="Actividad de placas siguientes"
                disabled={(safePage + 1) * 50 >= rows.length}
                onClick={() => setPage(safePage + 1)}
              >
                <ChevronRight />
              </Button>
            </div>
          </div>
        </Section>
      </div>
      <div className="grid lg:grid-cols-2 gap-6">
        <CountTable title="Accesos por establecimiento" rows={data.by_business} />
        <CountTable title="Accesos por sucursal" rows={data.by_branch} />
        <CountTable title="Accesos por lote" rows={data.by_lot} />
      </div>
    </>
  );
}
