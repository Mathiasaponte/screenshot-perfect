import { Link, Outlet, useRouterState } from "@tanstack/react-router";
import { useState } from "react";
import { useSuspenseQuery } from "@tanstack/react-query";
import {
  LayoutDashboard,
  Building2,
  MapPin,
  Cpu,
  Link2,
  ChartNoAxesCombined,
  Package,
  Settings2,
  PanelLeftClose,
  PanelLeftOpen,
  ChevronsUpDown,
  LogOut,
  ChevronRight,
  ShieldCheck,
  Radio,
  Command,
  Layers3,
  ClipboardList,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { workspaceOptions } from "@/lib/admin/query";
const navigation = [
  { to: "/admin/inicio", label: "Inicio", icon: LayoutDashboard },
  { to: "/admin/establecimientos", label: "Establecimientos", icon: Building2 },
  { to: "/admin/sucursales", label: "Sucursales", icon: MapPin },
  { to: "/admin/dispositivos", label: "Placas", icon: Cpu },
  { to: "/admin/lotes", label: "Lotes", icon: Layers3 },
  { to: "/admin/destinos", label: "Destinos", icon: Link2 },
  { to: "/admin/solicitudes", label: "Solicitudes", icon: ClipboardList },
  { to: "/admin/analytics", label: "Analytics", icon: ChartNoAxesCombined },
  { to: "/admin/inventario", label: "Inventario", icon: Package },
  { to: "/admin/configuracion", label: "Configuración", icon: Settings2 },
] as const;
export function Brand({ compact = false }: { compact?: boolean }) {
  return (
    <div className="flex items-center gap-3">
      <span className="brand-mark">
        <Radio size={23} strokeWidth={2} />
      </span>
      {!compact && (
        <div className="sidebar-label">
          <div className="text-[16px] font-bold leading-6 whitespace-nowrap">
            NOMAA<span className="text-primary">.</span>
          </div>
          <div className="text-[9px] uppercase text-muted-foreground">Device management</div>
        </div>
      )}
    </div>
  );
}
export function AdminShell() {
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const path = useRouterState({ select: (s) => s.location.pathname });
  const { data } = useSuspenseQuery(workspaceOptions());
  const profile = data.profiles.find((p) => p.id === data.userId);
  const role = data.roles.find((r) => r.user_id === data.userId)?.role;
  const current = navigation.find((n) => n.to === path);
  const immersive = path === "/admin/inicio";
  const compact = collapsed || immersive;
  const initials = (profile?.full_name || profile?.email || "AT").slice(0, 2).toUpperCase();
  return (
    <div className="min-h-screen">
      <aside
        className={`app-sidebar ${compact ? "collapsed" : ""} ${immersive ? "immersive" : ""} ${mobileOpen ? "mobile-open" : ""}`}
      >
        <div className="h-[91px] flex items-center px-5">
          <Brand compact={compact} />
        </div>
        <div className="mx-4 mb-7 border border-border rounded-md bg-secondary/40 px-3 py-3 flex items-center gap-3">
          <Command size={17} className="text-muted-foreground shrink-0" />
          {!compact && (
            <>
              <div className="sidebar-label min-w-0 flex-1">
                <div className="font-medium text-xs">Workspace</div>
                <div className="text-[10px] text-muted-foreground mt-1">Administración interna</div>
              </div>
              <ChevronsUpDown size={13} className="sidebar-label text-muted-foreground" />
            </>
          )}
        </div>
        {!compact && (
          <div className="sidebar-label text-[9px] text-muted-foreground uppercase px-7 mb-3">
            Plataforma
          </div>
        )}
        <nav className="px-3 space-y-1">
          {navigation.map((item) => (
            <div
              key={item.to}
              className={
                item.to === "/admin/configuracion" ? "pt-6 mt-5 border-t border-border" : ""
              }
            >
              <Link
                to={item.to}
                title={item.label}
                className={`nav-link ${path === item.to ? "active" : ""}`}
                onClick={() => setMobileOpen(false)}
              >
                <item.icon size={18} />
                {!compact && <span className="sidebar-label">{item.label}</span>}
              </Link>
            </div>
          ))}
        </nav>
        <div className="mt-auto p-4">
          {!compact && (
            <div className="sidebar-label px-3 pb-5">
              <div className="flex items-center gap-2 text-[10px] text-muted-foreground">
                <span className="connection-dot" />
                Lovable Cloud conectado
              </div>
              <div className="text-[10px] text-muted-foreground mt-2">Entorno privado</div>
            </div>
          )}
          <div className="border-t border-border pt-4 flex gap-3 items-center">
            <span className="bg-secondary border border-border rounded-md w-9 h-9 flex items-center justify-center font-semibold text-xs shrink-0">
              {initials}
            </span>
            {!compact && (
              <div className="sidebar-label min-w-0 flex-1">
                <div className="truncate text-xs font-medium">
                  {profile?.full_name || "Administrador"}
                </div>
                <div className="text-muted-foreground text-[10px] mt-1 capitalize">{role}</div>
              </div>
            )}
            <Button
              variant="ghost"
              size="icon"
              title="Cerrar sesión"
              aria-label="Cerrar sesión"
              onClick={() => supabase.auth.signOut()}
            >
              <LogOut size={15} />
            </Button>
          </div>
        </div>
      </aside>
      <div className={`app-main ${compact ? "collapsed" : ""}`}>
        {immersive ? (
          <main className="immersive-content">
            <Outlet />
          </main>
        ) : (
          <>
            <header className="topbar">
              <div className="flex items-center gap-4">
                <Button
                  variant="ghost"
                  size="icon"
                  aria-label="Alternar menú"
                  title="Alternar menú"
                  onClick={() => {
                    if (window.innerWidth < 768) setMobileOpen(!mobileOpen);
                    else setCollapsed(!collapsed);
                  }}
                >
                  {collapsed ? <PanelLeftOpen /> : <PanelLeftClose />}
                </Button>
                <div className="flex items-center gap-2 text-xs">
                  <span className="text-muted-foreground hidden sm:inline">Workspace</span>
                  <ChevronRight size={12} className="text-muted-foreground hidden sm:inline" />
                  <span>{current?.label}</span>
                </div>
              </div>
              <div className="flex items-center gap-2 text-[10px] text-muted-foreground">
                <ShieldCheck size={14} className="text-success" />
                <span className="hidden sm:inline">Acceso interno</span>
                <span className="border border-border rounded px-2 py-1 uppercase">v1.0</span>
              </div>
            </header>
            <main className="page-content">
              <Outlet />
            </main>
            <footer className="mx-8 py-6 border-t border-border flex items-center justify-between text-[10px] text-muted-foreground">
              <span>
                © {new Date().getFullYear()} NOMAA ·{" "}
                <span className="opacity-70">Powered by Aponte's Tech</span>
              </span>
              <span>Administración de dispositivos NFC & QR</span>
            </footer>
          </>
        )}
      </div>
    </div>
  );
}
