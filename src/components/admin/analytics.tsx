import { useState } from "react";
import { useSuspenseQuery } from "@tanstack/react-query";
import { ArrowUpRight, Cpu, Building2, Activity, MapPin, Layers3 } from "lucide-react";
import { workspaceOptions } from "@/lib/admin/query";
import { PageHeading, Stat, Section, Empty, dateLabel } from "./common";
import { ActivityChart } from "./overview";
export function Analytics() {
  const [days, setDays] = useState(30);
  const { data } = useSuspenseQuery(workspaceOptions(days));
  const s = data.summary;
  return (
    <>
      <PageHeading
        title="Analytics"
        description="Accesos reales registrados por placas, negocios, sucursales y lotes."
      >
        <select
          aria-label="Periodo de analytics"
          className="select-input !w-auto"
          value={days}
          onChange={(e) => setDays(Number(e.target.value))}
        >
          <option value={7}>Últimos 7 días</option>
          <option value={30}>Últimos 30 días</option>
          <option value={90}>Últimos 90 días</option>
        </select>
      </PageHeading>
      <div className="grid sm:grid-cols-2 xl:grid-cols-3 gap-4 mb-6">
        <Stat
          label="Accesos totales"
          value={s.redirects}
          note="Todo el historial"
          icon={<ArrowUpRight size={17} />}
        />
        <Stat
          label="Accesos del periodo"
          value={s.period_redirects}
          note={`Últimos ${days} días`}
          icon={<Activity size={17} />}
        />
        <Stat
          label="Esta semana"
          value={s.week_redirects}
          note="Últimos 7 días"
          icon={<Activity size={17} />}
        />
        <Stat
          label="Este mes"
          value={s.month_redirects}
          note="Últimos 30 días"
          icon={<Activity size={17} />}
        />
        <Stat
          label="Placas sin actividad"
          value={s.no_activity}
          note={
            data.activity.latest
              ? `Último acceso: ${dateLabel(data.activity.latest)}`
              : "Sin accesos registrados"
          }
          icon={<Cpu size={17} />}
        />
      </div>
      <div className="mb-6">
        <Section title="Actividad por día">
          <ActivityChart daily={s.daily} />
        </Section>
      </div>
      <div className="grid lg:grid-cols-2 gap-6">
        <Section
          title="Accesos por placa"
          action={<Cpu size={16} className="text-muted-foreground" />}
        >
          {s.by_device.length ? (
            <table className="data-table">
              <thead>
                <tr>
                  <th>Placa</th>
                  <th className="text-right">Accesos</th>
                </tr>
              </thead>
              <tbody>
                {s.by_device.map((d) => (
                  <tr key={d.internal_code}>
                    <td className="font-mono text-primary">{d.internal_code}</td>
                    <td className="text-right font-mono">{d.total}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : (
            <Empty title="Sin actividad por placa" description="No hay accesos registrados." />
          )}
        </Section>
        <Section
          title="Accesos por establecimiento"
          action={<Building2 size={16} className="text-muted-foreground" />}
        >
          {s.by_business.length ? (
            <table className="data-table">
              <thead>
                <tr>
                  <th>Establecimiento</th>
                  <th className="text-right">Accesos</th>
                </tr>
              </thead>
              <tbody>
                {s.by_business.map((b) => (
                  <tr key={b.name}>
                    <td>{b.name}</td>
                    <td className="text-right font-mono">{b.total}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : (
            <Empty
              title="Sin actividad por establecimiento"
              description="No hay accesos registrados."
            />
          )}
        </Section>
        <Section
          title="Accesos por sucursal"
          action={<MapPin size={16} className="text-muted-foreground" />}
        >
          {s.by_branch.length ? (
            <table className="data-table">
              <thead>
                <tr>
                  <th>Sucursal</th>
                  <th className="text-right">Accesos</th>
                </tr>
              </thead>
              <tbody>
                {s.by_branch.map((b) => (
                  <tr key={b.name}>
                    <td>{b.name}</td>
                    <td className="text-right font-mono">{b.total}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : (
            <Empty
              title="Sin actividad por sucursal"
              description="No hay accesos asociados a sucursales."
            />
          )}
        </Section>
        <Section
          title="Accesos por lote"
          action={<Layers3 size={16} className="text-muted-foreground" />}
        >
          {s.by_lot.length ? (
            <table className="data-table">
              <thead>
                <tr>
                  <th>Lote</th>
                  <th className="text-right">Accesos</th>
                </tr>
              </thead>
              <tbody>
                {s.by_lot.map((b) => (
                  <tr key={b.name}>
                    <td>{b.name}</td>
                    <td className="text-right font-mono">{b.total}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : (
            <Empty title="Sin actividad por lote" description="No hay accesos asociados a lotes." />
          )}
        </Section>
      </div>
      <p className="mt-6 text-[11px] text-muted-foreground">
        QR y NFC usan la misma URL y se contabilizan como acceso general salvo una señal fiable. No
        se guarda IP ni información personal.
      </p>
    </>
  );
}
