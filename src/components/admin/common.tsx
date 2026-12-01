import type { ReactNode } from "react";
import { Inbox, ArrowUpRight } from "lucide-react";
import { Button } from "@/components/ui/button";
export function Status({ status }: { status: string }) {
  const labels: Record<string, string> = {
    activo: "Activo",
    activa: "Activa",
    disponible: "Disponible",
    pendiente: "Pendiente de configuración",
    inactivo: "Inactivo",
    inactiva: "Inactiva",
    baja: "Baja definitiva",
    mantenimiento: "Mantenimiento",
  };
  return <span className={`status-badge status-${status}`}>{labels[status] ?? status}</span>;
}
export function Empty({
  title = "Sin registros todavía",
  description = "Los nuevos registros aparecerán aquí.",
  action,
}: {
  title?: string;
  description?: string;
  action?: ReactNode;
}) {
  return (
    <div className="empty-state">
      <div className="empty-symbol">
        <Inbox size={23} />
      </div>
      <h3 className="text-sm font-medium">{title}</h3>
      <p className="text-xs text-muted-foreground max-w-sm leading-5">{description}</p>
      {action}
    </div>
  );
}
export function PageHeading({
  title,
  description,
  children,
}: {
  title: string;
  description: string;
  children?: ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-4 mb-7">
      <div>
        <div className="flex items-center gap-3">
          <h1 className="page-title">{title}</h1>
        </div>
        <p className="text-muted-foreground text-xs mt-2 leading-5">{description}</p>
      </div>
      <div className="flex flex-wrap gap-2">{children}</div>
    </div>
  );
}
export function Section({
  title,
  children,
  action,
}: {
  title: string;
  children: ReactNode;
  action?: ReactNode;
}) {
  return (
    <section className="section-frame">
      <div className="section-heading">
        <h2>{title}</h2>
        {action}
      </div>
      {children}
    </section>
  );
}
export function Stat({
  label,
  value,
  icon,
  note,
}: {
  label: string;
  value: number;
  icon: ReactNode;
  note: string;
}) {
  return (
    <div className="stat-card">
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs text-muted-foreground">{label}</span>
        <span className="stat-icon">{icon}</span>
      </div>
      <div className="stat-value mt-3">{value.toLocaleString("es")}</div>
      <div className="text-[10px] mt-2 text-muted-foreground">{note}</div>
    </div>
  );
}
export function dateLabel(date: string | null) {
  return date
    ? new Intl.DateTimeFormat("es", { day: "2-digit", month: "short", year: "numeric" }).format(
        new Date(date),
      )
    : "—";
}
export function ExternalUrl({ url }: { url: string }) {
  return (
    <Button variant="link" asChild className="p-0 h-auto text-xs max-w-[230px]">
      <a href={url} target="_blank" rel="noopener noreferrer">
        <span className="truncate">{url.replace(/^https?:\/\//, "")}</span>
        <ArrowUpRight size={12} />
      </a>
    </Button>
  );
}
