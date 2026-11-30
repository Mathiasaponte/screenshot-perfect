import { useQuery, useSuspenseQuery } from '@tanstack/react-query';
import { Link } from '@tanstack/react-router';
import { useServerFn } from '@tanstack/react-start';
import { useEffect, useMemo, useRef, useState } from 'react';
import type { Map as MapLibreMap, Marker } from 'maplibre-gl';
import { ArrowUpRight, Crosshair, MapPinOff, Minus, Plus, X } from 'lucide-react';
import { workspaceOptions } from '@/lib/admin/query';
import { getDeviceActivity } from '@/lib/admin/admin.functions';
import { Status, dateLabel } from './common';

const CANCUN: [number, number] = [-86.8466, 21.1419];
const STYLE = 'https://tiles.openfreemap.org/styles/dark';
// Decorative anchors only: real places used for ambient pulses, never shown as business data.
const ZONES: { name: string; at: [number, number] }[] = [
  { name: 'Centro', at: [-86.8475, 21.1619] }, { name: 'Zona Hotelera', at: [-86.7765, 21.1013] },
  { name: 'Puerto Cancún', at: [-86.8085, 21.1600] }, { name: 'Alfredo V. Bonfil', at: [-86.8622, 21.0928] },
  { name: 'Punta Cancún', at: [-86.7468, 21.1365] }, { name: 'Av. Tulum', at: [-86.8270, 21.1430] },
];
type Kind = 'active' | 'inactive' | 'pending';
const kindOf = (status: string): Kind => status === 'activo' ? 'active' : status === 'desactivado' ? 'inactive' : 'pending';
const timeLabel = (d: string | null) => d ? new Intl.DateTimeFormat('es', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' }).format(new Date(d)) : '—';

function useReducedMotion() {
  const [r, setR] = useState(false);
  useEffect(() => { const m = window.matchMedia('(prefers-reduced-motion: reduce)'); setR(m.matches); const f = () => setR(m.matches); m.addEventListener('change', f); return () => m.removeEventListener('change', f); }, []);
  return r;
}
function CountUp({ value, reduced, delay = 0 }: { value: number; reduced: boolean; delay?: number }) {
  const [shown, setShown] = useState(reduced ? value : 0);
  useEffect(() => {
    if (reduced) { setShown(value); return; }
    let raf = 0; const start = performance.now() + delay; const from = 0;
    const tick = (t: number) => { const p = Math.min(1, Math.max(0, (t - start) / 900)); setShown(Math.round(from + (value - from) * (1 - Math.pow(1 - p, 3)))); if (p < 1) raf = requestAnimationFrame(tick); };
    raf = requestAnimationFrame(tick); return () => cancelAnimationFrame(raf);
  }, [value, reduced, delay]);
  return <>{shown.toLocaleString('es')}</>;
}

export function InicioMap() {
  const { data } = useSuspenseQuery(workspaceOptions());
  const activityFn = useServerFn(getDeviceActivity);
  const activity = useQuery({ queryKey: ['device-activity'], queryFn: () => activityFn(), staleTime: 30_000, refetchInterval: 60_000 });
  const reduced = useReducedMotion();
  const box = useRef<HTMLDivElement>(null), mapEl = useRef<HTMLDivElement>(null), canvas = useRef<HTMLCanvasElement>(null);
  const mapRef = useRef<MapLibreMap | null>(null), markers = useRef<Marker[]>([]);
  const energy = useRef(0), pointer = useRef({ x: -9999, y: -9999 });
  const [ready, setReady] = useState(false), [mapError, setMapError] = useState(false);
  const [selected, setSelected] = useState<string | null>(null), [showPending, setShowPending] = useState(false);
  const [cursor, setCursor] = useState<{ lng: number; lat: number } | null>(null), [zoom, setZoom] = useState(12);

  const placed = useMemo(() => data.devices.flatMap(d => {
    const br = data.branches.find(b => b.id === d.branch_id);
    if (!br || br.latitude == null || br.longitude == null) return [];
    return [{ device: d, branch: br, lng: Number(br.longitude), lat: Number(br.latitude) }];
  }), [data]);
  const pending = data.devices.filter(d => !placed.some(p => p.device.id === d.id));
  const located = data.branches.filter(b => b.latitude != null && b.longitude != null).length;
  const s = data.summary;
  const lastActivity = activity.data?.latest ?? null;

  // Map setup (browser only).
  useEffect(() => {
    let cancelled = false; let map: MapLibreMap | null = null;
    (async () => {
      try {
        const ml = await import('maplibre-gl');
        await import('maplibre-gl/dist/maplibre-gl.css');
        const worker = (await import('maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url')).default;
        ml.setWorkerUrl(worker);
        if (cancelled || !mapEl.current) return;
        map = new ml.Map({ container: mapEl.current, style: STYLE, center: CANCUN, zoom: 11.6, minZoom: 8, maxZoom: 18, pitch: 0, attributionControl: { compact: true }, keyboard: true });
        mapRef.current = map;
        map.on('load', () => { if (!cancelled) { setReady(true); setZoom(map!.getZoom()); } });
        map.on('error', e => { if (!map?.loaded() && String(e.error?.message ?? '').includes('style')) setMapError(true); });
        map.on('mousemove', e => setCursor({ lng: e.lngLat.lng, lat: e.lngLat.lat }));
        map.on('zoom', () => setZoom(map!.getZoom()));
        map.on('move', () => { energy.current = Math.min(1, energy.current + 0.04); });
      } catch { setMapError(true); }
    })();
    return () => { cancelled = true; markers.current.forEach(m => m.remove()); map?.remove(); mapRef.current = null; };
  }, []);

  // Real device markers.
  useEffect(() => {
    const map = mapRef.current; if (!ready || !map) return;
    let alive = true;
    import('maplibre-gl').then(ml => {
      if (!alive) return;
      markers.current.forEach(m => m.remove());
      markers.current = placed.map(p => {
        const el = document.createElement('button');
        el.type = 'button'; el.className = `device-pin pin-${kindOf(p.device.status)}`;
        el.setAttribute('aria-label', `Dispositivo ${p.device.internal_code}, ${p.branch.name}`);
        el.innerHTML = '<span></span>';
        el.addEventListener('click', ev => { ev.stopPropagation(); setSelected(p.device.id); map.easeTo({ center: [p.lng, p.lat], duration: reduced ? 0 : 700 }); });
        return new ml.Marker({ element: el }).setLngLat([p.lng, p.lat]).addTo(map);
      });
    });
    return () => { alive = false; };
  }, [ready, placed, reduced]);

  // Ambient layer: calm by default, wakes with pointer/keyboard, settles after idle.
  useEffect(() => {
    const c = canvas.current, host = box.current; if (!c || !host) return;
    const ctx = c.getContext('2d'); if (!ctx) return;
    let w = 0, h = 0, raf = 0, last = performance.now();
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const resize = () => { w = host.clientWidth; h = host.clientHeight; c.width = w * dpr; c.height = h * dpr; c.style.width = w + 'px'; c.style.height = h + 'px'; ctx.setTransform(dpr, 0, 0, dpr, 0, 0); };
    resize(); const ro = new ResizeObserver(resize); ro.observe(host);
    const n = Math.round(Math.min(90, Math.max(30, (host.clientWidth * host.clientHeight) / 18000)));
    const parts = Array.from({ length: n }, () => ({ x: Math.random() * w, y: Math.random() * h, vx: (Math.random() - .5) * .08, vy: (Math.random() - .5) * .08, r: Math.random() * 1.2 + .4, a: Math.random() * .5 + .2 }));
    let links: { a: number; b: number; t: number; life: number }[] = [];
    let heading = Math.random() * Math.PI * 2;
    const draw = (t: number) => {
      const dt = Math.min(50, t - last); last = t;
      energy.current = Math.max(0, energy.current - dt * 0.00035);
      const e = energy.current, map = mapRef.current;
      ctx.clearRect(0, 0, w, h);
      heading += (Math.sin(t * 0.0002) * 0.002) + e * 0.004;
      const flowX = Math.cos(heading) * (0.02 + e * 0.25), flowY = Math.sin(heading) * (0.02 + e * 0.25);
      for (const p of parts) {
        const dx = p.x - pointer.current.x, dy = p.y - pointer.current.y, d2 = dx * dx + dy * dy;
        if (d2 < 14000 && e > 0.02) { const f = (1 - d2 / 14000) * 0.6 * e; p.vx += dx / Math.sqrt(d2 + 1) * f; p.vy += dy / Math.sqrt(d2 + 1) * f; }
        p.vx = p.vx * 0.96 + flowX * 0.04; p.vy = p.vy * 0.96 + flowY * 0.04;
        p.x += p.vx * dt * 0.06; p.y += p.vy * dt * 0.06;
        if (p.x < 0) p.x += w; if (p.x > w) p.x -= w; if (p.y < 0) p.y += h; if (p.y > h) p.y -= h;
        ctx.fillStyle = `rgba(120,170,255,${p.a * (0.45 + e * 0.55)})`;
        ctx.beginPath(); ctx.arc(p.x, p.y, p.r + e * 0.6, 0, 6.283); ctx.fill();
      }
      if (map) {
        const pts = ZONES.map(z => map.project(z.at));
        // Breathing zone pulses.
        pts.forEach((pt, i) => {
          const phase = ((t * 0.00025 + i * 0.37) % 1);
          ctx.strokeStyle = `rgba(52,120,246,${(1 - phase) * (0.18 + e * 0.25)})`; ctx.lineWidth = 1;
          ctx.beginPath(); ctx.arc(pt.x, pt.y, 6 + phase * (40 + e * 30), 0, 6.283); ctx.stroke();
        });
        // Connection lines that appear, carry a signal and fade.
        if (links.length < 2 + Math.round(e * 4) && Math.random() < 0.006 + e * 0.03) {
          const a = Math.floor(Math.random() * pts.length); let b = Math.floor(Math.random() * pts.length); if (b === a) b = (b + 1) % pts.length;
          links.push({ a, b, t: 0, life: 2600 + Math.random() * 1800 });
        }
        links = links.filter(l => (l.t += dt) < l.life);
        for (const l of links) {
          const A = pts[l.a]!, B = pts[l.b]!, k = l.t / l.life, fade = Math.sin(k * Math.PI);
          const mx = (A.x + B.x) / 2, my = (A.y + B.y) / 2 - Math.hypot(B.x - A.x, B.y - A.y) * 0.18;
          ctx.strokeStyle = `rgba(52,120,246,${0.22 * fade})`; ctx.setLineDash([2, 5]);
          ctx.beginPath(); ctx.moveTo(A.x, A.y); ctx.quadraticCurveTo(mx, my, B.x, B.y); ctx.stroke(); ctx.setLineDash([]);
          const q = Math.min(1, k * 1.3), sx = (1 - q) * (1 - q) * A.x + 2 * (1 - q) * q * mx + q * q * B.x, sy = (1 - q) * (1 - q) * A.y + 2 * (1 - q) * q * my + q * q * B.y;
          ctx.fillStyle = `rgba(160,200,255,${0.9 * fade})`; ctx.beginPath(); ctx.arc(sx, sy, 1.8, 0, 6.283); ctx.fill();
        }
      }
      if (!document.hidden) raf = requestAnimationFrame(draw);
    };
    const wake = (amt: number) => { energy.current = Math.min(1, energy.current + amt); };
    const onMove = (ev: PointerEvent) => { const r = host.getBoundingClientRect(); pointer.current = { x: ev.clientX - r.left, y: ev.clientY - r.top }; wake(0.05); };
    const onLeave = () => { pointer.current = { x: -9999, y: -9999 }; };
    const onKey = (ev: KeyboardEvent) => { if (ev.key.startsWith('Arrow') || ev.key === '+' || ev.key === '-') wake(0.35); if (ev.key === 'Escape') { setSelected(null); setShowPending(false); } };
    const onVis = () => { if (!document.hidden && !reduced) { last = performance.now(); raf = requestAnimationFrame(draw); } };
    host.addEventListener('pointermove', onMove); host.addEventListener('pointerleave', onLeave); window.addEventListener('keydown', onKey); document.addEventListener('visibilitychange', onVis);
    if (!reduced) raf = requestAnimationFrame(draw);
    return () => { cancelAnimationFrame(raf); ro.disconnect(); host.removeEventListener('pointermove', onMove); host.removeEventListener('pointerleave', onLeave); window.removeEventListener('keydown', onKey); document.removeEventListener('visibilitychange', onVis); };
  }, [reduced]);

  const sel = placed.find(p => p.device.id === selected);
  const dest = sel ? data.destinations.find(d => d.device_id === sel.device.id) : undefined;
  const business = sel ? data.businesses.find(b => b.id === sel.device.business_id) : undefined;
  const indicators = [
    { label: 'Dispositivos activos', value: s.active },
    { label: 'Negocios', value: s.businesses },
    { label: 'Sucursales', value: s.branches },
    { label: 'Redirecciones', value: s.redirects },
  ];

  return <div ref={box} className={`inicio ${ready ? 'is-ready' : ''}`}>
    <div ref={mapEl} className="inicio-map" aria-label="Mapa interactivo de Cancún" />
    <canvas ref={canvas} className="inicio-ambient" aria-hidden="true" />
    <div className="inicio-vignette" aria-hidden="true" />

    <header className="inicio-hud inicio-title">
      <div className="text-[10px] tracking-[0.3em] text-muted-foreground">APONTE'S TECH · CENTRO DE OPERACIONES</div>
      <h1 className="text-3xl sm:text-4xl font-semibold tracking-[0.18em] mt-2">INICIO</h1>
      <div className="font-mono text-[10px] text-muted-foreground mt-3 flex items-center gap-2"><span className="connection-dot" />CANCÚN, Q. ROO · 21.1619° N 86.8515° W</div>
    </header>

    <div className="inicio-hud inicio-readout font-mono" aria-live="off">
      <div><span>LAT</span>{cursor ? cursor.lat.toFixed(5) : '——'}</div>
      <div><span>LNG</span>{cursor ? cursor.lng.toFixed(5) : '——'}</div>
      <div><span>ZOOM</span>{zoom.toFixed(2)}</div>
    </div>

    <div className="inicio-hud inicio-controls">
      <button type="button" aria-label="Acercar" onClick={() => mapRef.current?.zoomIn()}><Plus size={14} /></button>
      <button type="button" aria-label="Alejar" onClick={() => mapRef.current?.zoomOut()}><Minus size={14} /></button>
      <button type="button" aria-label="Volver a Cancún" onClick={() => mapRef.current?.flyTo({ center: CANCUN, zoom: 11.6, duration: reduced ? 0 : 1200 })}><Crosshair size={14} /></button>
    </div>

    <dl className="inicio-hud inicio-metrics" aria-label="Indicadores reales">
      {indicators.map((m, i) => <div key={m.label} className="metric" style={{ animationDelay: `${300 + i * 90}ms` }}><dt>{m.label}</dt><dd className="font-mono"><CountUp value={m.value} reduced={reduced} delay={300 + i * 90} /></dd></div>)}
      <div className="metric" style={{ animationDelay: '660ms' }}><dt>Cobertura</dt><dd className="font-mono">{located}<small>/{data.branches.length} sucursales ubicadas</small></dd></div>
      <div className="metric" style={{ animationDelay: '750ms' }}><dt>Última actividad</dt><dd className="font-mono text-sm">{activity.isError ? 'No disponible' : activity.isPending ? '···' : timeLabel(lastActivity)}</dd></div>
    </dl>

    <div className="inicio-hud inicio-legend">
      <span><i className="pin-dot pin-active" />Activo</span><span><i className="pin-dot pin-pending" />Pendiente</span><span><i className="pin-dot pin-inactive" />Inactivo</span>
      <span className="text-muted-foreground">Pulsos y trazos: ambientación visual</span>
      {pending.length > 0 && <button type="button" className="pending-chip" onClick={() => setShowPending(v => !v)} aria-expanded={showPending}><MapPinOff size={12} />{pending.length} sin ubicación</button>}
    </div>

    {showPending && <div className="inicio-hud inicio-pending" role="dialog" aria-label="Dispositivos sin ubicación">
      <div className="flex items-center justify-between mb-3"><span className="text-[10px] tracking-[0.2em] text-muted-foreground">PENDIENTES DE UBICACIÓN</span><button type="button" aria-label="Cerrar" onClick={() => setShowPending(false)}><X size={14} /></button></div>
      <p className="text-[11px] text-muted-foreground mb-3">Su sucursal no tiene coordenadas. Agrega latitud y longitud en Sucursales para verlos en el mapa.</p>
      <ul className="space-y-2 max-h-48 overflow-y-auto">{pending.map(d => <li key={d.id} className="flex justify-between gap-3 text-xs"><span className="font-mono">{d.internal_code}</span><Status status={d.status} /></li>)}</ul>
      <Link to="/sucursales" className="inicio-link mt-4">Ir a Sucursales<ArrowUpRight size={12} /></Link>
    </div>}

    {sel && <aside className="inicio-hud inicio-card" role="dialog" aria-label={`Ficha de ${sel.device.internal_code}`}>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0"><div className="text-[10px] tracking-[0.2em] text-muted-foreground">DISPOSITIVO Nº {Number(sel.device.internal_code.replace(/\D/g, '')) || '—'}</div><h2 className="font-mono text-lg mt-1">{sel.device.internal_code}</h2></div>
        <button type="button" aria-label="Cerrar ficha" onClick={() => setSelected(null)}><X size={15} /></button>
      </div>
      <div className="mt-3 text-sm font-medium truncate">{business?.name ?? 'Sin negocio'}</div>
      <div className="text-xs text-muted-foreground truncate">{sel.branch.name}</div>
      <dl className="card-grid">
        <dt>Ubicación</dt><dd>{[sel.branch.address, sel.branch.city].filter(Boolean).join(', ') || sel.device.installation_location || '—'}</dd>
        <dt>Código público</dt><dd className="font-mono break-all">{sel.device.public_code}</dd>
        <dt>Estado</dt><dd><Status status={sel.device.status} /></dd>
        <dt>Destino</dt><dd className="break-all">{dest ? <span className={dest.is_active ? '' : 'text-muted-foreground line-through'}>{dest.destination_url.replace(/^https?:\/\//, '')}</span> : 'Sin destino'}</dd>
        <dt>Tipo de destino</dt><dd className="capitalize">{dest?.destination_type ?? '—'}</dd>
        <dt>Instalación</dt><dd>{dateLabel(sel.device.installed_at)}</dd>
        <dt>Última actividad</dt><dd>{timeLabel(activity.data?.last[sel.device.id] ?? null)}</dd>
      </dl>
      <Link to="/dispositivos" className="inicio-link mt-4">Abrir registro completo<ArrowUpRight size={12} /></Link>
    </aside>}

    {ready && placed.length === 0 && !sel && <div className="inicio-hud inicio-empty">Aún no hay dispositivos con ubicación registrada.</div>}
    {mapError && <div className="inicio-hud inicio-empty">No se pudo cargar el mapa. Revisa tu conexión y recarga la página.</div>}
  </div>;
}
