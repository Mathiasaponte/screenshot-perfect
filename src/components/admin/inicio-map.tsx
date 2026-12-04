import { useQuery, useSuspenseQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useEffect, useMemo, useRef, useState } from "react";
import type { Map as MapLibreMap, GeoJSONSource, MapLayerMouseEvent } from "maplibre-gl";
import {
  ArrowLeft,
  ArrowUpRight,
  Crosshair,
  List,
  Minus,
  Plus,
  X,
  Pencil,
  MapPin,
} from "lucide-react";
import { workspaceOptions } from "@/lib/admin/query";
import { getDeviceActivity } from "@/lib/admin/admin.functions";
import { Status, dateLabel } from "./common";
import { STATUS_ORDER, dominantStatus } from "@/lib/admin/rules";
import {
  branchFeatures,
  branchMapState,
  hasValidCoordinates,
  isTestBranch,
} from "@/lib/admin/map-locations";
import { Button } from "@/components/ui/button";
import { ContextActions, RecordActions } from "./context-actions";
import { RecordEditor, type RecordRow } from "./record-editor";
import { canAdmin } from "@/lib/admin/permissions";

const CANCUN: [number, number] = [-86.8466, 21.1419];
const STYLE = "https://tiles.openfreemap.org/styles/dark";
// Decorative anchors only: real places used for ambient pulses, never shown as business data.
const ZONES: { name: string; at: [number, number] }[] = [
  { name: "Centro", at: [-86.8475, 21.1619] },
  { name: "Zona Hotelera", at: [-86.7765, 21.1013] },
  { name: "Puerto Cancún", at: [-86.8085, 21.16] },
  { name: "Alfredo V. Bonfil", at: [-86.8622, 21.0928] },
  { name: "Punta Cancún", at: [-86.7468, 21.1365] },
  { name: "Av. Tulum", at: [-86.827, 21.143] },
];
export const STATUS_LABEL: Record<string, string> = {
  activo: "Activo",
  mantenimiento: "Mantenimiento",
  disponible: "Disponible",
  desactivado: "Desactivado",
};
// Colors mirror the status tokens in styles.css (success, warning, primary, muted).
const STATUS_COLOR: Record<string, string> = {
  activo: "#2fc48f",
  mantenimiento: "#f2b551",
  disponible: "#3478f6",
  desactivado: "#98a4b3",
};
const timeLabel = (d: string | null) =>
  d
    ? new Intl.DateTimeFormat("es", {
        day: "2-digit",
        month: "short",
        hour: "2-digit",
        minute: "2-digit",
      }).format(new Date(d))
    : "—";

function useReducedMotion() {
  const [r, setR] = useState(false);
  useEffect(() => {
    const m = window.matchMedia("(prefers-reduced-motion: reduce)");
    setR(m.matches);
    const f = () => setR(m.matches);
    m.addEventListener("change", f);
    return () => m.removeEventListener("change", f);
  }, []);
  return r;
}
function CountUp({
  value,
  reduced,
  delay = 0,
}: {
  value: number;
  reduced: boolean;
  delay?: number;
}) {
  const [shown, setShown] = useState(reduced ? value : 0);
  useEffect(() => {
    if (reduced) {
      setShown(value);
      return;
    }
    let raf = 0;
    const start = performance.now() + delay;
    const from = 0;
    const tick = (t: number) => {
      const p = Math.min(1, Math.max(0, (t - start) / 900));
      setShown(Math.round(from + (value - from) * (1 - Math.pow(1 - p, 3))));
      if (p < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [value, reduced, delay]);
  return <>{shown.toLocaleString("es")}</>;
}

export function InicioMap() {
  const { data } = useSuspenseQuery(workspaceOptions());
  const activityFn = useServerFn(getDeviceActivity);
  const activity = useQuery({
    queryKey: ["device-activity"],
    queryFn: () => activityFn(),
    staleTime: 30_000,
    refetchInterval: 60_000,
    refetchIntervalInBackground: false,
  });
  const reduced = useReducedMotion();
  const reducedRef = useRef(reduced);
  reducedRef.current = reduced;
  const box = useRef<HTMLDivElement>(null),
    mapEl = useRef<HTMLDivElement>(null),
    canvas = useRef<HTMLCanvasElement>(null);
  const latEl = useRef<HTMLSpanElement>(null),
    lngEl = useRef<HTMLSpanElement>(null),
    zoomEl = useRef<HTMLSpanElement>(null);
  const mapRef = useRef<MapLibreMap | null>(null);
  const energy = useRef(0),
    pointer = useRef({ x: -9999, y: -9999 });
  const [ready, setReady] = useState(false),
    [mapError, setMapError] = useState(false);
  const [branchId, setBranchId] = useState<string | null>(null),
    [deviceId, setDeviceId] = useState<string | null>(null);
  const [showList, setShowList] = useState(false);
  const [mapPoint, setMapPoint] = useState<{ latitude: number; longitude: number } | null>(null);
  const [branchEditor, setBranchEditor] = useState<{
    row: RecordRow | null;
    values: RecordRow;
  } | null>(null);
  const canOperate = canAdmin(data.roles.find((r) => r.user_id === data.userId)?.role, "operation");

  // One point per located branch; its devices are grouped, never offset from the stored coordinates.
  const locations = useMemo(
    () =>
      data.branches.filter(hasValidCoordinates).map((b) => {
        const devices = data.devices.filter((d) => d.branch_id === b.id);
        return {
          branch: b,
          devices,
          lng: Number(b.longitude),
          lat: Number(b.latitude),
          status: branchMapState(b, devices.length),
        };
      }),
    [data],
  );
  const geojson = useMemo(() => branchFeatures(data.branches, data.devices), [data]);
  const pendingBranches = data.branches.filter((b) => !hasValidCoordinates(b));
  const unplaced = data.devices.filter(
    (d) => !d.branch_id || pendingBranches.some((b) => b.id === d.branch_id),
  );
  const s = data.summary;
  const geoRef = useRef(geojson);
  geoRef.current = geojson;

  // Map setup: a single MapLibre instance per mount, removed on unmount.
  useEffect(() => {
    let cancelled = false;
    let map: MapLibreMap | null = null;
    let frame = 0;
    let lngLat: { lng: number; lat: number } | null = null;
    const paint = () => {
      frame = 0;
      if (lngLat && latEl.current && lngEl.current) {
        latEl.current.textContent = lngLat.lat.toFixed(5);
        lngEl.current.textContent = lngLat.lng.toFixed(5);
      }
      if (map && zoomEl.current) zoomEl.current.textContent = map.getZoom().toFixed(2);
    };
    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(paint);
    };
    (async () => {
      try {
        const ml = await import("maplibre-gl");
        await import("maplibre-gl/dist/maplibre-gl.css");
        const worker = (await import("maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url")).default;
        ml.setWorkerUrl(worker);
        if (cancelled || !mapEl.current) return;
        map = new ml.Map({
          container: mapEl.current,
          style: STYLE,
          center: CANCUN,
          zoom: 11.6,
          minZoom: 8,
          maxZoom: 18,
          attributionControl: { compact: true },
          keyboard: true,
        });
        mapRef.current = map;
        map.on("load", () => {
          if (cancelled || !map) return;
          map.addSource("locations", {
            type: "geojson",
            data: geoRef.current,
            cluster: true,
            clusterMaxZoom: 14,
            clusterRadius: 44,
            clusterProperties: { devices: ["+", ["get", "count"]] },
          });
          const color = [
            "match",
            ["get", "status"],
            "con_placas",
            STATUS_COLOR["activo"] ?? "",
            "sin_placas",
            STATUS_COLOR["disponible"] ?? "",
            STATUS_COLOR["desactivado"] ?? "",
          ] as unknown as string;
          map.addLayer({
            id: "cluster-halo",
            type: "circle",
            source: "locations",
            filter: ["has", "point_count"],
            paint: {
              "circle-color": "#3478f6",
              "circle-opacity": 0.12,
              "circle-radius": ["step", ["get", "point_count"], 22, 10, 28, 50, 36],
            },
          });
          map.addLayer({
            id: "clusters",
            type: "circle",
            source: "locations",
            filter: ["has", "point_count"],
            paint: {
              "circle-color": "#0b0f14",
              "circle-stroke-color": "#3478f6",
              "circle-stroke-width": 1.5,
              "circle-radius": ["step", ["get", "point_count"], 14, 10, 18, 50, 24],
            },
          });
          map.addLayer({
            id: "cluster-count",
            type: "symbol",
            source: "locations",
            filter: ["has", "point_count"],
            layout: {
              "text-field": ["to-string", ["get", "point_count"]],
              "text-font": ["Noto Sans Regular"],
              "text-size": 11,
              "text-allow-overlap": true,
            },
            paint: { "text-color": "#f5f7fa" },
          });
          map.addLayer({
            id: "location-halo",
            type: "circle",
            source: "locations",
            filter: ["!", ["has", "point_count"]],
            paint: {
              "circle-color": color,
              "circle-opacity": 0.18,
              "circle-radius": ["case", [">", ["get", "count"], 1], 17, 11],
            },
          });
          map.addLayer({
            id: "locations",
            type: "circle",
            source: "locations",
            filter: ["!", ["has", "point_count"]],
            paint: {
              "circle-color": ["case", [">", ["get", "count"], 1], "#0b0f14", color],
              "circle-stroke-color": color,
              "circle-stroke-width": ["case", [">", ["get", "count"], 1], 1.5, 0],
              "circle-radius": ["case", [">", ["get", "count"], 1], 11, 5],
            },
          });
          map.addLayer({
            id: "location-count",
            type: "symbol",
            source: "locations",
            filter: ["all", ["!", ["has", "point_count"]], [">", ["get", "count"], 1]],
            layout: {
              "text-field": ["to-string", ["get", "count"]],
              "text-font": ["Noto Sans Regular"],
              "text-size": 10,
              "text-allow-overlap": true,
            },
            paint: { "text-color": "#f5f7fa" },
          });
          map.on("click", "clusters", async (e: MapLayerMouseEvent) => {
            const f = e.features?.[0];
            if (!f || !map) return;
            const zoom = await (
              map.getSource("locations") as GeoJSONSource
            ).getClusterExpansionZoom(Number(f.properties["cluster_id"]));
            map.easeTo({
              center: (f.geometry as { coordinates: [number, number] }).coordinates,
              zoom,
              duration: reducedRef.current ? 0 : 600,
            });
          });
          map.on("click", "locations", (e: MapLayerMouseEvent) => {
            const id = e.features?.[0]?.properties["branchId"];
            if (typeof id === "string") {
              setBranchId(id);
              setDeviceId(null);
              setShowList(false);
            }
          });
          for (const layer of ["clusters", "locations"]) {
            map.on("mouseenter", layer, () => {
              if (map) map.getCanvas().style.cursor = "pointer";
            });
            map.on("mouseleave", layer, () => {
              if (map) map.getCanvas().style.cursor = "";
            });
          }
          setReady(true);
          schedule();
        });
        map.on("error", (e) => {
          if (!map?.isStyleLoaded()) {
            console.error("map error", e.error?.message);
            setMapError(true);
          }
        });
        map.on("mousemove", (e) => {
          lngLat = e.lngLat;
          schedule();
        });
        map.on("zoom", schedule);
        map.on("move", () => {
          energy.current = Math.min(1, energy.current + 0.04);
        });
      } catch {
        setMapError(true);
      }
    })();
    return () => {
      cancelled = true;
      if (frame) cancelAnimationFrame(frame);
      map?.remove();
      mapRef.current = null;
    };
  }, []);

  // Push data changes into the existing source instead of rebuilding layers.
  useEffect(() => {
    const src = ready
      ? (mapRef.current?.getSource("locations") as GeoJSONSource | undefined)
      : undefined;
    src?.setData(geojson);
  }, [ready, geojson]);

  // Ambient layer: calm by default, wakes with pointer/keyboard, settles after idle. Purely decorative.
  useEffect(() => {
    const c = canvas.current,
      host = box.current;
    if (!c || !host) return;
    const ctx = c.getContext("2d");
    if (!ctx) return;
    let w = 0,
      h = 0,
      raf = 0,
      last = performance.now();
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const resize = () => {
      w = host.clientWidth;
      h = host.clientHeight;
      c.width = w * dpr;
      c.height = h * dpr;
      c.style.width = w + "px";
      c.style.height = h + "px";
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(host);
    const coarse = window.matchMedia("(pointer: coarse)").matches;
    const n = Math.round(Math.min(coarse ? 40 : 90, Math.max(24, (w * h) / 18000)));
    const parts = Array.from({ length: n }, () => ({
      x: Math.random() * w,
      y: Math.random() * h,
      vx: (Math.random() - 0.5) * 0.08,
      vy: (Math.random() - 0.5) * 0.08,
      r: Math.random() * 1.2 + 0.4,
      a: Math.random() * 0.5 + 0.2,
    }));
    let links: { a: number; b: number; t: number; life: number }[] = [];
    let heading = Math.random() * Math.PI * 2;
    const draw = (t: number) => {
      raf = 0;
      const dt = Math.min(50, t - last);
      last = t;
      energy.current = Math.max(0, energy.current - dt * 0.00035);
      const e = energy.current,
        map = mapRef.current;
      ctx.clearRect(0, 0, w, h);
      heading += Math.sin(t * 0.0002) * 0.002 + e * 0.004;
      const flowX = Math.cos(heading) * (0.02 + e * 0.25),
        flowY = Math.sin(heading) * (0.02 + e * 0.25);
      for (const p of parts) {
        const dx = p.x - pointer.current.x,
          dy = p.y - pointer.current.y,
          d2 = dx * dx + dy * dy;
        if (d2 < 14000 && e > 0.02) {
          const f = (1 - d2 / 14000) * 0.6 * e,
            d = Math.sqrt(d2 + 1);
          p.vx += (dx / d) * f;
          p.vy += (dy / d) * f;
        }
        p.vx = p.vx * 0.96 + flowX * 0.04;
        p.vy = p.vy * 0.96 + flowY * 0.04;
        p.x += p.vx * dt * 0.06;
        p.y += p.vy * dt * 0.06;
        if (p.x < 0) p.x += w;
        if (p.x > w) p.x -= w;
        if (p.y < 0) p.y += h;
        if (p.y > h) p.y -= h;
        ctx.fillStyle = `rgba(120,170,255,${p.a * (0.45 + e * 0.55)})`;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r + e * 0.6, 0, 6.283);
        ctx.fill();
      }
      if (map) {
        const pts = ZONES.map((z) => map.project(z.at));
        pts.forEach((pt, i) => {
          const phase = (t * 0.00025 + i * 0.37) % 1;
          ctx.strokeStyle = `rgba(52,120,246,${(1 - phase) * (0.18 + e * 0.25)})`;
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.arc(pt.x, pt.y, 6 + phase * (40 + e * 30), 0, 6.283);
          ctx.stroke();
        });
        if (links.length < 2 + Math.round(e * 4) && Math.random() < 0.006 + e * 0.03) {
          const a = Math.floor(Math.random() * pts.length);
          let b = Math.floor(Math.random() * pts.length);
          if (b === a) b = (b + 1) % pts.length;
          links.push({ a, b, t: 0, life: 2600 + Math.random() * 1800 });
        }
        links = links.filter((l) => (l.t += dt) < l.life);
        for (const l of links) {
          const A = pts[l.a],
            B = pts[l.b];
          if (!A || !B) continue;
          const k = l.t / l.life,
            fade = Math.sin(k * Math.PI);
          const mx = (A.x + B.x) / 2,
            my = (A.y + B.y) / 2 - Math.hypot(B.x - A.x, B.y - A.y) * 0.18;
          ctx.strokeStyle = `rgba(52,120,246,${0.22 * fade})`;
          ctx.setLineDash([2, 5]);
          ctx.beginPath();
          ctx.moveTo(A.x, A.y);
          ctx.quadraticCurveTo(mx, my, B.x, B.y);
          ctx.stroke();
          ctx.setLineDash([]);
          const q = Math.min(1, k * 1.3),
            sx = (1 - q) * (1 - q) * A.x + 2 * (1 - q) * q * mx + q * q * B.x,
            sy = (1 - q) * (1 - q) * A.y + 2 * (1 - q) * q * my + q * q * B.y;
          ctx.fillStyle = `rgba(160,200,255,${0.9 * fade})`;
          ctx.beginPath();
          ctx.arc(sx, sy, 1.8, 0, 6.283);
          ctx.fill();
        }
      }
      if (!document.hidden) raf = requestAnimationFrame(draw);
    };
    const wake = (amt: number) => {
      energy.current = Math.min(1, energy.current + amt);
    };
    const onMove = (ev: PointerEvent) => {
      const r = host.getBoundingClientRect();
      pointer.current = { x: ev.clientX - r.left, y: ev.clientY - r.top };
      wake(0.05);
    };
    const onLeave = () => {
      pointer.current = { x: -9999, y: -9999 };
    };
    const onKey = (ev: KeyboardEvent) => {
      if (ev.key.startsWith("Arrow") || ev.key === "+" || ev.key === "-") wake(0.35);
      if (ev.key === "Escape") {
        setBranchId(null);
        setShowList(false);
      }
    };
    const onVis = () => {
      if (!document.hidden && !reduced && !raf) {
        last = performance.now();
        raf = requestAnimationFrame(draw);
      }
    };
    host.addEventListener("pointermove", onMove, { passive: true });
    host.addEventListener("pointerleave", onLeave);
    window.addEventListener("keydown", onKey);
    document.addEventListener("visibilitychange", onVis);
    if (!reduced) raf = requestAnimationFrame(draw);
    return () => {
      if (raf) cancelAnimationFrame(raf);
      ro.disconnect();
      host.removeEventListener("pointermove", onMove);
      host.removeEventListener("pointerleave", onLeave);
      window.removeEventListener("keydown", onKey);
      document.removeEventListener("visibilitychange", onVis);
    };
  }, [reduced]);

  const loc = locations.find((l) => l.branch.id === branchId);
  const business = loc ? data.businesses.find((b) => b.id === loc.branch.business_id) : undefined;
  const device = loc
    ? loc.devices.length === 1
      ? loc.devices[0]
      : loc.devices.find((d) => d.id === deviceId)
    : undefined;
  const dest = device ? data.destinations.find((d) => d.device_id === device.id) : undefined;
  const flyTo = (l: (typeof locations)[number]) => {
    mapRef.current?.flyTo({
      center: [l.lng, l.lat],
      zoom: Math.max(15, mapRef.current.getZoom()),
      duration: reduced ? 0 : 1000,
    });
    setBranchId(l.branch.id);
    setDeviceId(null);
    setShowList(false);
  };
  const indicators = [
    { label: "Dispositivos activos", value: s.active },
    { label: "Negocios", value: s.businesses },
    { label: "Sucursales", value: s.branches },
    { label: "Redirecciones", value: s.redirects },
  ];
  const mapActions = [
    {
      label: "Volver a Cancún",
      icon: Crosshair,
      run: () => mapRef.current?.flyTo({ center: CANCUN, zoom: 11.6, duration: reduced ? 0 : 600 }),
    },
    ...(loc ? [{ label: "Centrar sucursal", icon: MapPin, run: () => flyTo(loc) }] : []),
    ...(loc && canOperate
      ? [
          {
            label: "Editar sucursal",
            icon: Pencil,
            run: () => setBranchEditor({ row: loc.branch, values: {} }),
          },
        ]
      : []),
    ...(!loc && mapPoint && canOperate && data.businesses.length
      ? [
          {
            label: "Crear sucursal aquí",
            icon: Plus,
            run: () => setBranchEditor({ row: null, values: mapPoint }),
          },
        ]
      : []),
  ];

  return (
    <div ref={box} className={`inicio ${ready ? "is-ready" : ""}`}>
      <ContextActions actions={mapActions}>
        <div
          ref={mapEl}
          className="inicio-map"
          aria-label="Mapa interactivo de Cancún"
          onContextMenu={(event) => {
            const map = mapRef.current;
            if (!map || !ready) return;
            const rect = event.currentTarget.getBoundingClientRect();
            const point: [number, number] = [event.clientX - rect.left, event.clientY - rect.top];
            const feature = map.queryRenderedFeatures(point, { layers: ["locations"] })[0];
            const id = feature?.properties["branchId"];
            const at = map.unproject(point);
            setBranchId(typeof id === "string" ? id : null);
            setDeviceId(null);
            setMapPoint({ latitude: at.lat, longitude: at.lng });
          }}
        />
      </ContextActions>
      <canvas ref={canvas} className="inicio-ambient" aria-hidden="true" />
      <div className="inicio-vignette" aria-hidden="true" />

      <header className="inicio-hud inicio-title">
        <div className="text-[10px] tracking-[0.3em] text-muted-foreground">
          NOMAA · CENTRO DE OPERACIONES
        </div>
        <h1 className="text-3xl sm:text-4xl font-semibold tracking-[0.18em] mt-2">INICIO</h1>
        <div className="font-mono text-[10px] text-muted-foreground mt-3 flex items-center gap-2">
          <span className="connection-dot" />
          CANCÚN, Q. ROO · 21.1619° N 86.8515° W
        </div>
      </header>

      <div className="inicio-hud inicio-readout font-mono" aria-hidden="true">
        <div>
          <span>LAT</span>
          <b ref={latEl}>——</b>
        </div>
        <div>
          <span>LNG</span>
          <b ref={lngEl}>——</b>
        </div>
        <div>
          <span>ZOOM</span>
          <b ref={zoomEl}>11.60</b>
        </div>
      </div>

      <div className="inicio-hud inicio-controls">
        <RecordActions actions={mapActions} label="Acciones del mapa" />
        {canOperate && data.businesses.length > 0 && (
          <Button
            variant="ghost"
            size="icon"
            aria-label="Crear sucursal en el centro del mapa"
            title="Crear sucursal en el centro del mapa"
            onClick={() => {
              const center = mapRef.current?.getCenter();
              if (center)
                setBranchEditor({
                  row: null,
                  values: { latitude: center.lat, longitude: center.lng },
                });
            }}
          >
            <MapPin size={14} />
          </Button>
        )}
        <button type="button" aria-label="Acercar" onClick={() => mapRef.current?.zoomIn()}>
          <Plus size={14} />
        </button>
        <button type="button" aria-label="Alejar" onClick={() => mapRef.current?.zoomOut()}>
          <Minus size={14} />
        </button>
        <button
          type="button"
          aria-label="Volver a Cancún"
          onClick={() =>
            mapRef.current?.flyTo({ center: CANCUN, zoom: 11.6, duration: reduced ? 0 : 1200 })
          }
        >
          <Crosshair size={14} />
        </button>
        <button
          type="button"
          aria-label="Lista de ubicaciones"
          aria-expanded={showList}
          onClick={() => {
            setShowList((v) => !v);
            setBranchId(null);
          }}
        >
          <List size={14} />
        </button>
      </div>

      <dl className="inicio-hud inicio-metrics" aria-label="Indicadores reales">
        {indicators.map((m, i) => (
          <div key={m.label} className="metric" style={{ animationDelay: `${300 + i * 90}ms` }}>
            <dt>{m.label}</dt>
            <dd className="font-mono">
              <CountUp value={m.value} reduced={reduced} delay={300 + i * 90} />
            </dd>
          </div>
        ))}
        <div className="metric" style={{ animationDelay: "660ms" }}>
          <dt>Cobertura</dt>
          <dd className="font-mono">
            {locations.length}
            <small>/{data.branches.length} sucursales ubicadas</small>
          </dd>
        </div>
        <div className="metric" style={{ animationDelay: "750ms" }}>
          <dt>Última actividad</dt>
          <dd className="font-mono text-sm">
            {activity.isError
              ? "No disponible"
              : activity.isPending
                ? "···"
                : timeLabel(activity.data.latest)}
          </dd>
        </div>
      </dl>

      <div className="inicio-hud inicio-legend">
        {["con_placas", "sin_placas", "inactiva"].map((st) => (
          <span key={st}>
            <i className={`pin-dot pin-${st}`} />
            {
              { con_placas: "Con placas", sin_placas: "Sin placas", inactiva: "Sucursal inactiva" }[
                st
              ]
            }
          </span>
        ))}
        <span className="text-muted-foreground">Pulsos y trazos: ambientación visual</span>
        {(pendingBranches.length > 0 || unplaced.length > 0) && (
          <button
            type="button"
            className="pending-chip"
            onClick={() => {
              setShowList(true);
              setBranchId(null);
            }}
          >
            {pendingBranches.length} sucursales sin ubicación
          </button>
        )}
      </div>

      {showList && (
        <div className="inicio-hud inicio-pending" role="dialog" aria-label="Ubicaciones">
          <div className="flex items-center justify-between mb-3">
            <span className="text-[10px] tracking-[0.2em] text-muted-foreground">UBICACIONES</span>
            <button type="button" aria-label="Cerrar" onClick={() => setShowList(false)}>
              <X size={14} />
            </button>
          </div>
          {locations.length > 0 && (
            <ul className="space-y-1 mb-4">
              {locations.map((l) => (
                <ContextActions
                  key={l.branch.id}
                  actions={[{ label: "Ver sucursal", icon: Crosshair, run: () => flyTo(l) }]}
                >
                  <li>
                    <Button
                      variant="ghost"
                      type="button"
                      className="loc-row"
                      onClick={() => flyTo(l)}
                    >
                      <i className={`pin-dot pin-${l.status}`} />
                      <span className="truncate flex-1 text-left">{l.branch.name}</span>
                      <span className="font-mono text-muted-foreground">{l.devices.length}</span>
                    </Button>
                  </li>
                </ContextActions>
              ))}
            </ul>
          )}
          <div className="text-[10px] tracking-[0.2em] text-warning mb-2">
            PENDIENTES DE UBICACIÓN
          </div>
          {pendingBranches.length ? (
            <ul className="space-y-2 max-h-40 overflow-y-auto">
              {pendingBranches.map((b) => (
                <li key={b.id} className="flex justify-between gap-3 text-xs">
                  <span className="truncate">{b.name}</span>
                  <span className="text-muted-foreground shrink-0">
                    {data.devices.filter((d) => d.branch_id === b.id).length} disp.
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-[11px] text-muted-foreground">
              Todas las sucursales tienen coordenadas.
            </p>
          )}
          {unplaced.some((d) => !d.branch_id) && (
            <p className="text-[11px] text-muted-foreground mt-3">
              {unplaced.filter((d) => !d.branch_id).length} dispositivos sin sucursal asignada.
            </p>
          )}
          <Link to="/admin/sucursales" className="inicio-link mt-4">
            Completar en Sucursales
            <ArrowUpRight size={12} />
          </Link>
        </div>
      )}

      {loc && (
        <aside
          className="inicio-hud inicio-card"
          role="dialog"
          aria-label={`Ubicación ${loc.branch.name}`}
        >
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              {device && loc.devices.length > 1 ? (
                <button
                  type="button"
                  className="inicio-link mb-2"
                  onClick={() => setDeviceId(null)}
                >
                  <ArrowLeft size={12} />
                  {loc.devices.length} dispositivos
                </button>
              ) : (
                <div className="text-[10px] tracking-[0.2em] text-muted-foreground">
                  {loc.devices.length} {loc.devices.length === 1 ? "DISPOSITIVO" : "DISPOSITIVOS"}
                </div>
              )}
              <div className="text-sm font-medium truncate mt-1">
                {business?.name ?? "Sin negocio"}
              </div>
              <div className="text-xs text-muted-foreground truncate">{loc.branch.name}</div>
              {isTestBranch(loc.branch, data.businesses) && (
                <span className="status-badge mt-2">Sucursal de prueba</span>
              )}
            </div>
            <RecordActions actions={mapActions} label="Acciones de la sucursal" />
            <button type="button" aria-label="Cerrar ficha" onClick={() => setBranchId(null)}>
              <X size={15} />
            </button>
          </div>
          <p className="text-[11px] text-muted-foreground mt-2">
            {[loc.branch.address, loc.branch.city].filter(Boolean).join(", ") ||
              "Sin dirección registrada"}
          </p>
          <dl className="card-grid">
            <dt>Estado de sucursal</dt>
            <dd>{loc.branch.status === "activo" ? "Activa" : "Inactiva"}</dd>
            <dt>Latitud</dt>
            <dd className="font-mono">{loc.lat.toFixed(5)}</dd>
            <dt>Longitud</dt>
            <dd className="font-mono">{loc.lng.toFixed(5)}</dd>
            <dt>Placas</dt>
            <dd>{loc.devices.length}</dd>
            <dt>Estado de placas</dt>
            <dd>
              {loc.devices.length
                ? STATUS_LABEL[dominantStatus(loc.devices.map((d) => d.status))]
                : "Sin placas asignadas"}
            </dd>
          </dl>
          {device ? (
            <>
              <div className="mt-4 pt-3 border-t border-border">
                <div className="text-[10px] tracking-[0.2em] text-muted-foreground">
                  PLACA · {device.internal_code}
                </div>
                <h2 className="font-mono text-lg mt-1">
                  {device.physical_code ?? device.internal_code}
                </h2>
              </div>
              <dl className="card-grid">
                <dt>Ubicación</dt>
                <dd>{device.installation_location || "—"}</dd>
                <dt>Código físico</dt>
                <dd className="font-mono break-all">{device.physical_code ?? "Sin asignar"}</dd>
                <dt>Estado</dt>
                <dd>
                  <Status status={device.status} />
                </dd>
                <dt>Destino</dt>
                <dd className="break-all">
                  {dest ? (
                    <span className={dest.is_active ? "" : "text-muted-foreground line-through"}>
                      {dest.destination_url.replace(/^https?:\/\//, "")}
                    </span>
                  ) : (
                    "Sin destino"
                  )}
                </dd>
                <dt>Tipo de destino</dt>
                <dd>{dest?.destination_type ?? "—"}</dd>
                <dt>Instalación</dt>
                <dd>{dateLabel(device.installed_at)}</dd>
                <dt>Redirecciones</dt>
                <dd className="font-mono">{activity.data?.counts[device.id] ?? 0}</dd>
                <dt>Última actividad</dt>
                <dd>{timeLabel(activity.data?.last[device.id] ?? null)}</dd>
              </dl>
              <Link to="/admin/dispositivos" className="inicio-link mt-4">
                Abrir registro completo
                <ArrowUpRight size={12} />
              </Link>
            </>
          ) : (
            <ul className="mt-4 pt-3 border-t border-border space-y-1 max-h-72 overflow-y-auto">
              {!loc.devices.length && (
                <li className="text-xs text-muted-foreground">Sin placas asignadas</li>
              )}
              {[...loc.devices]
                .sort(
                  (a, b) =>
                    STATUS_ORDER.indexOf(a.status as never) -
                    STATUS_ORDER.indexOf(b.status as never),
                )
                .map((d) => (
                  <li key={d.id}>
                    <button type="button" className="loc-row" onClick={() => setDeviceId(d.id)}>
                      <span className="font-mono flex-1 text-left">
                        {d.physical_code ?? d.internal_code}
                      </span>
                      <Status status={d.status} />
                    </button>
                  </li>
                ))}
            </ul>
          )}
        </aside>
      )}

      {ready && geojson.features.length === 0 && !loc && !showList && (
        <div className="inicio-hud inicio-empty">
          Aún no hay sucursales con ubicación registrada.
        </div>
      )}
      {mapError && (
        <div className="inicio-hud inicio-empty">
          No se pudo cargar el mapa. Revisa tu conexión y recarga la página.
        </div>
      )}
      {branchEditor && (
        <RecordEditor
          table="branches"
          row={branchEditor.row}
          initialValues={branchEditor.values}
          data={data}
          onClose={() => setBranchEditor(null)}
        />
      )}
    </div>
  );
}
