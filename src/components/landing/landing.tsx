import { Link } from "@tanstack/react-router";
import { useState } from "react";
import {
  ArrowRight, ArrowDown, Star, MessageCircle, UtensilsCrossed, Instagram, Globe, CalendarCheck,
  BookOpen, Info, Sparkles, Nfc, ScanLine, Smartphone, MapPinned, Link2, Building2, Package,
  History, ChartNoAxesCombined, Cpu, Radio, Lock,
} from "lucide-react";
import hero from "@/assets/nomaa-placa-hero.jpg.asset.json";
import cafe from "@/assets/nomaa-placa-cafe.jpg.asset.json";
import { salesContactUrl } from "./config";

const destinations = [
  { icon: Star, title: "Google Reviews", text: "Facilita que tus clientes dejen su opinión." },
  { icon: MessageCircle, title: "WhatsApp", text: "Abre una conversación directa con tu negocio." },
  { icon: UtensilsCrossed, title: "Menús digitales", text: "Tu carta siempre actualizada." },
  { icon: Instagram, title: "Instagram", text: "Lleva visitas a tus redes sociales." },
  { icon: Globe, title: "Páginas web", text: "Tu sitio, a un toque." },
  { icon: CalendarCheck, title: "Reservaciones", text: "Agenda y reserva sin fricción." },
  { icon: BookOpen, title: "Catálogos", text: "Productos y servicios al alcance." },
  { icon: Info, title: "Información de servicios", text: "Horarios, indicaciones y más." },
  { icon: Sparkles, title: "Destinos personalizados", text: "Cualquier experiencia digital que necesites." },
];
const sectors = [
  { title: "Restaurantes", text: "Menús, reseñas y reservaciones." },
  { title: "Hoteles", text: "Servicios, información y experiencias para huéspedes." },
  { title: "Comercios", text: "Catálogos, redes sociales y promociones." },
  { title: "Empresas y profesionales", text: "Contacto, portafolios e información corporativa." },
];
const platform = [
  { icon: Cpu, title: "Administración de placas" },
  { icon: Link2, title: "Configuración de destinos" },
  { icon: Building2, title: "Establecimientos y sucursales" },
  { icon: Package, title: "Control de inventario" },
  { icon: History, title: "Historial de actividad" },
  { icon: ChartNoAxesCombined, title: "Estadísticas de accesos" },
];
const swaps = [
  { key: "instagram", label: "Instagram", icon: Instagram, url: "instagram.com/tu-negocio" },
  { key: "menu", label: "Menú digital", icon: UtensilsCrossed, url: "tu-negocio.com/menu" },
] as const;
const nav = [
  ["Inicio", "#inicio"], ["Cómo funciona", "#como-funciona"], ["Posibilidades", "#posibilidades"],
  ["Plataforma", "#plataforma"], ["Contacto", "#contacto"],
] as const;

function Wordmark() {
  return (
    <a href="#inicio" className="flex items-center gap-2.5" aria-label="NOMAA, inicio">
      <span className="brand-mark"><Radio size={20} /></span>
      <span className="text-[17px] font-bold tracking-tight">NOMAA<span className="text-primary">.</span></span>
    </a>
  );
}

function SwapDemo() {
  const [active, setActive] = useState<(typeof swaps)[number]["key"]>("instagram");
  const current = swaps.find((s) => s.key === active)!;
  return (
    <div className="lp-card p-6 sm:p-10">
      <div className="grid gap-8 md:grid-cols-[1fr_auto_1fr] md:items-center">
        <div>
          <div className="lp-eyebrow">Placa física</div>
          <div className="mt-3 font-mono text-sm sm:text-base break-all">go.nomaa.app/000002</div>
          <div className="mt-4 inline-flex items-center gap-2 text-xs text-muted-foreground"><Lock size={13} />Dirección permanente · no cambia</div>
        </div>
        <ArrowRight className="hidden md:block text-primary" />
        <div>
          <div className="lp-eyebrow">Destino actual</div>
          <div key={current.key} className="lp-swap mt-3 flex items-center gap-3">
            <span className="lp-icon"><current.icon size={18} /></span>
            <div className="min-w-0"><div className="font-semibold">{current.label}</div><div className="text-xs text-muted-foreground truncate">{current.url}</div></div>
          </div>
        </div>
      </div>
      <div className="mt-8 pt-6 border-t border-border flex flex-wrap items-center gap-3">
        <span className="text-xs text-muted-foreground mr-2">Prueba cambiar el destino:</span>
        {swaps.map((s) => (
          <button key={s.key} type="button" aria-pressed={active === s.key} onClick={() => setActive(s.key)} className={`lp-chip ${active === s.key ? "active" : ""}`}>
            <s.icon size={14} />{s.label}
          </button>
        ))}
      </div>
    </div>
  );
}

function PanelMockup() {
  return (
    <div className="lp-card overflow-hidden" aria-hidden="true">
      <div className="flex items-center gap-1.5 px-4 py-3 border-b border-border"><span className="lp-dot" /><span className="lp-dot" /><span className="lp-dot" /><span className="ml-3 text-[10px] text-muted-foreground">Panel NOMAA · vista ilustrativa</span></div>
      <div className="grid grid-cols-[56px_1fr] min-h-[300px]">
        <div className="border-r border-border p-3 space-y-3">{platform.map((p) => <span key={p.title} className="lp-icon !w-8 !h-8"><p.icon size={14} /></span>)}</div>
        <div className="p-5 space-y-4">
          <div className="h-3 w-32 rounded bg-secondary" />
          <div className="grid grid-cols-3 gap-3">{[0, 1, 2].map((i) => <div key={i} className="h-16 rounded-md border border-border bg-secondary/40" />)}</div>
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="grid grid-cols-[70px_1fr_60px] gap-3 items-center">
              <div className="h-2.5 rounded bg-secondary" /><div className="h-2.5 rounded bg-secondary/60" /><div className="h-5 rounded-full bg-primary/20" />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

export function Landing() {
  return (
    <div className="landing">
      <header className="lp-header">
        <div className="lp-container flex items-center justify-between h-16">
          <Wordmark />
          <nav className="hidden md:flex items-center gap-7 text-sm text-muted-foreground">
            {nav.slice(1).map(([label, href]) => <a key={href} href={href} className="hover:text-foreground transition-colors">{label}</a>)}
          </nav>
          <a href="#contacto" className="lp-btn lp-btn-ghost !h-9 !px-4 text-xs">Contacto</a>
        </div>
      </header>

      <main>
        <section id="inicio" className="lp-container grid gap-12 lg:grid-cols-[1.05fr_0.95fr] items-center pt-12 pb-20 lg:pt-20 lg:pb-28">
          <div className="lp-rise">
            <div className="lp-eyebrow">Tecnología NFC + QR para negocios</div>
            <h1 className="lp-display mt-6">Tu negocio, a un toque <em>de distancia.</em></h1>
            <p className="mt-6 text-base sm:text-lg text-muted-foreground max-w-xl leading-relaxed">Tecnología NFC + QR que conecta tu negocio con tus clientes. Una experiencia sencilla, flexible y administrada desde una sola plataforma.</p>
            <div className="mt-9 flex flex-wrap gap-3">
              <a href="#posibilidades" className="lp-btn lp-btn-primary">Descubrir NOMAA<ArrowRight size={16} /></a>
              <a href="#como-funciona" className="lp-btn lp-btn-ghost">Cómo funciona<ArrowDown size={16} /></a>
            </div>
          </div>
          <figure className="lp-hero-media lp-rise" style={{ animationDelay: "120ms" }}>
            <img src={hero.url} alt="Placa vertical NOMAA de acrílico con soporte, código QR y símbolo NFC, con un teléfono acercándose" width={1152} height={1440} fetchPriority="high" className="w-full h-full object-cover" />
            <span className="lp-pulse" aria-hidden="true" />
            <figcaption className="lp-caption">Placa vertical · acrílico · QR + NFC <span className="opacity-60">· imagen ilustrativa</span></figcaption>
          </figure>
        </section>

        <section className="lp-section border-y border-border">
          <div className="lp-container grid gap-12 lg:grid-cols-2 items-center">
            <img src={cafe.url} alt="Placa NOMAA sobre el mostrador de una cafetería" width={1472} height={1104} loading="lazy" className="rounded-xl border border-border w-full aspect-[4/3] object-cover" />
            <div>
              <div className="lp-eyebrow">01 · Qué es NOMAA</div>
              <h2 className="lp-h2 mt-4">Más que una placa. <em>Una conexión inteligente.</em></h2>
              <p className="mt-6 text-muted-foreground leading-relaxed">NOMAA une tecnología física y digital para que los negocios puedan ofrecer experiencias accesibles con un simple toque o escaneo. Cada placa conecta a tus clientes con el destino que tu negocio necesita.</p>
              <div className="mt-8 grid sm:grid-cols-2 gap-4">
                <div className="lp-card p-5"><Nfc className="text-primary" size={20} /><div className="mt-3 font-semibold text-sm">La placa</div><p className="text-xs text-muted-foreground mt-1 leading-relaxed">La interfaz física: QR impreso y chip NFC integrado.</p></div>
                <div className="lp-card p-5"><Link2 className="text-primary" size={20} /><div className="mt-3 font-semibold text-sm">La plataforma</div><p className="text-xs text-muted-foreground mt-1 leading-relaxed">NOMAA administra la conexión digital detrás de cada placa.</p></div>
              </div>
            </div>
          </div>
        </section>

        <section id="como-funciona" className="lp-section">
          <div className="lp-container">
            <div className="lp-eyebrow">02 · Cómo funciona</div>
            <h2 className="lp-h2 mt-4 max-w-2xl">Tres pasos. <em>Cero complicaciones.</em></h2>
            <ol className="mt-12 grid gap-5 md:grid-cols-3">
              {[
                { n: "01", icon: MapPinned, t: "Coloca tu placa.", d: "Un diseño personalizado, listo para integrarse a tu negocio." },
                { n: "02", icon: Smartphone, t: "Acerca o escanea.", d: "Tus clientes pueden acercar su teléfono por NFC o usar la cámara con el QR." },
                { n: "03", icon: ScanLine, t: "Conecta con tu destino.", d: "NOMAA dirige al visitante al contenido que hayas configurado." },
              ].map((s) => (
                <li key={s.n} className="lp-card p-7">
                  <div className="flex items-center justify-between"><span className="font-mono text-xs text-muted-foreground">{s.n}</span><span className="lp-icon"><s.icon size={18} /></span></div>
                  <h3 className="mt-10 text-lg font-semibold">{s.t}</h3>
                  <p className="mt-2 text-sm text-muted-foreground leading-relaxed">{s.d}</p>
                </li>
              ))}
            </ol>
            <p className="mt-6 text-xs text-muted-foreground">La lectura NFC depende de que el teléfono la tenga disponible y activada; el QR funciona con la cámara.</p>
          </div>
        </section>

        <section id="posibilidades" className="lp-section border-t border-border">
          <div className="lp-container">
            <div className="lp-eyebrow">03 · Posibilidades</div>
            <h2 className="lp-h2 mt-4">Una placa. <em>Infinitas posibilidades.</em></h2>
            <div className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {destinations.map((d) => (
                <div key={d.title} className="lp-card lp-hover p-6 flex gap-4"><span className="lp-icon shrink-0"><d.icon size={18} /></span><div className="min-w-0"><div className="font-semibold text-sm">{d.title}</div><p className="text-xs text-muted-foreground mt-1">{d.text}</p></div></div>
              ))}
            </div>
            <div className="mt-14 grid gap-px bg-border rounded-xl overflow-hidden border border-border sm:grid-cols-2 lg:grid-cols-4">
              {sectors.map((s) => <div key={s.title} className="bg-background p-6"><div className="font-semibold">{s.title}</div><p className="text-sm text-muted-foreground mt-2">{s.text}</p></div>)}
            </div>
            <p className="mt-5 text-sm text-muted-foreground">Y cualquier negocio que quiera conectar sus espacios físicos con experiencias digitales.</p>
          </div>
        </section>

        <section className="lp-section lp-feature">
          <div className="lp-container grid gap-12 lg:grid-cols-[0.9fr_1.1fr] items-center">
            <div>
              <div className="lp-eyebrow">04 · El diferenciador</div>
              <h2 className="lp-h2 mt-4">Cambia el destino. <em>Conserva la placa.</em></h2>
              <p className="mt-6 text-muted-foreground leading-relaxed">Cada placa NOMAA tiene una dirección permanente. Desde nuestra plataforma puedes cambiar el destino al que dirige cuando lo necesites. No tienes que volver a imprimir tu QR ni reprogramar el NFC.</p>
            </div>
            <SwapDemo />
          </div>
        </section>

        <section id="plataforma" className="lp-section">
          <div className="lp-container grid gap-12 lg:grid-cols-2 items-center">
            <div>
              <div className="lp-eyebrow">05 · La plataforma</div>
              <h2 className="lp-h2 mt-4">Todo conectado. <em>Todo bajo control.</em></h2>
              <p className="mt-6 text-muted-foreground leading-relaxed">Detrás de cada placa existe una infraestructura tecnológica propia para administrar conexiones, ubicaciones e inventario.</p>
              <ul className="mt-8 grid sm:grid-cols-2 gap-3">
                {platform.map((p) => <li key={p.title} className="flex items-center gap-3 text-sm"><p.icon size={16} className="text-primary shrink-0" />{p.title}</li>)}
              </ul>
            </div>
            <PanelMockup />
          </div>
        </section>

        <section id="contacto" className="lp-section">
          <div className="lp-container">
            <div className="lp-cta">
              <h2 className="lp-h2">Conecta tu negocio <em>con NOMAA.</em></h2>
              <p className="mt-5 text-muted-foreground max-w-xl mx-auto">Descubre una nueva forma de conectar tus espacios físicos con experiencias digitales.</p>
              <div className="mt-9">
                {salesContactUrl ? (
                  <a href={salesContactUrl} target="_blank" rel="noopener noreferrer" className="lp-btn lp-btn-primary">Solicitar información<ArrowRight size={16} /></a>
                ) : (
                  <p className="inline-flex items-center gap-2 text-sm text-muted-foreground border border-border rounded-full px-5 py-3">Canal de contacto comercial disponible muy pronto.</p>
                )}
              </div>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-border">
        <div className="lp-container py-12 grid gap-10 md:grid-cols-[1fr_auto] items-start">
          <div><Wordmark /><p className="mt-3 text-sm text-muted-foreground">Tecnología NFC + QR para negocios.</p></div>
          <nav aria-label="Pie de página" className="flex flex-wrap gap-x-6 gap-y-3 text-sm text-muted-foreground">
            {nav.map(([label, href]) => <a key={href} href={href} className="hover:text-foreground transition-colors">{label}</a>)}
          </nav>
        </div>
        <div className="lp-container py-6 border-t border-border flex flex-wrap justify-between gap-3 text-[11px] text-muted-foreground">
          <span>© {new Date().getFullYear()} NOMAA · Powered by Aponte's Tech</span>
          <Link to="/admin" className="opacity-60 hover:opacity-100 transition-opacity">Acceso interno</Link>
        </div>
      </footer>
    </div>
  );
}
