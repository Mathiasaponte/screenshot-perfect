import { Link } from "@tanstack/react-router";
import {
  ArrowRight,
  Nfc,
  ScanLine,
  Star,
  MessageCircle,
  UtensilsCrossed,
  Instagram,
  Globe,
  CalendarCheck,
  BookOpen,
  Check,
  MapPin,
  Plus,
  Smartphone,
  Store,
  Coffee,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import logo from "@/assets/nomaa-logo.avif.asset.json";
import product from "@/assets/placas-google.png.asset.json";
import cutout from "@/assets/placas-recorte.png.asset.json";
import real from "@/assets/placas-reales.png.asset.json";
import { commercialPrices, commercialContactUrl } from "./config";

const destinations = [
  {
    icon: Star,
    title: "Reseñas de Google",
    text: "Haz más fácil que tus clientes compartan una opinión honesta.",
  },
  {
    icon: MessageCircle,
    title: "WhatsApp",
    text: "Un acceso directo a la conversación con tu negocio.",
  },
  {
    icon: UtensilsCrossed,
    title: "Menú digital",
    text: "Tu carta digital al alcance de tus clientes.",
  },
  { icon: Instagram, title: "Instagram", text: "Conecta tu espacio con tu comunidad." },
  { icon: Globe, title: "Sitio web", text: "Más información sobre lo que ofreces." },
  {
    icon: CalendarCheck,
    title: "Reservaciones",
    text: "Lleva al cliente a tu página de reservas.",
  },
  { icon: BookOpen, title: "Catálogos", text: "Tus productos y servicios en un solo lugar." },
];
const questions = [
  [
    "¿Qué incluye mi compra?",
    "Una placa física NOMAA con acceso NFC y QR, configuración inicial del destino, atención y seguimiento del equipo. También puedes solicitar cambios de destino a través de nosotros.",
  ],
  [
    "¿Todos los teléfonos pueden leer NFC?",
    "La lectura NFC depende de que el teléfono sea compatible y tenga esa función activada. El código QR ofrece una alternativa mediante la cámara y conexión a internet.",
  ],
  [
    "¿Puedo cambiar el destino después?",
    "Sí. Escríbenos por WhatsApp o llámanos para solicitar el cambio; nuestro equipo revisa y realiza la configuración. Conservas la misma placa y el mismo QR.",
  ],
  [
    "¿Necesito una cuenta o entrar a un panel?",
    "No. El equipo NOMAA administra la configuración y atiende tus solicitudes directamente.",
  ],
  [
    "¿La placa garantiza reseñas o una mejor posición en Google?",
    "No. La placa facilita el acceso, pero cada cliente decide si comparte su experiencia. Promovemos opiniones honestas, sin incentivos y sin promesas de posicionamiento.",
  ],
  [
    "¿Cómo funciona el precio de fundadores?",
    `La oferta vigente es de $${commercialPrices.founders} MXN por placa para los primeros ${commercialPrices.foundersCustomers} clientes. Los fundadores conservan ese precio especial en compras futuras dentro de la oferta. Para nuevos clientes posteriores, el precio es de $${commercialPrices.regular} MXN por placa. Confirma tu participación con nuestro equipo.`,
  ],
  [
    "¿Cómo coordino la entrega?",
    "La disponibilidad y los detalles de entrega se coordinan directamente con nuestro equipo antes de confirmar tu compra.",
  ],
];
const nav = [
  ["La placa", "#producto"],
  ["Cómo funciona", "#recorrido-pasos"],
  ["Precios", "#precios"],
  ["Preguntas", "#preguntas"],
] as const;
function Wordmark() {
  return (
    <a href="#inicio" className="lp-wordmark" aria-label="NOMAA, inicio">
      <img src={logo.url} alt="Logotipo de NOMAA" width={52} height={52} />
      <span>NOMAA</span>
    </a>
  );
}
function Contact({
  context = "information",
  children,
  outline = false,
}: {
  context?: Parameters<typeof commercialContactUrl>[0];
  children: React.ReactNode;
  outline?: boolean;
}) {
  const href = commercialContactUrl(context);
  return href ? (
    <Button asChild variant={outline ? "outline" : "default"} className="lp-contact">
      <a href={href} target="_blank" rel="noopener noreferrer">
        {children}
        <ArrowRight size={16} />
      </a>
    </Button>
  ) : null;
}
export function Landing() {
  return (
    <div className="landing">
      <header className="lp-header">
        <div className="lp-container flex h-20 items-center justify-between gap-4">
          <Wordmark />
          <nav
            aria-label="Navegación principal"
            className="hidden md:flex gap-7 text-sm text-muted-foreground"
          >
            {nav.map(([label, href]) => (
              <a key={href} href={href} className="hover:text-foreground">
                {label}
              </a>
            ))}
          </nav>
          <Contact context="purchase">Quiero mi placa</Contact>
        </div>
      </header>
      <main>
        <section id="inicio" className="lp-hero">
          <img
            className="lp-hero-product"
            src={product.url}
            alt="Placas de reseñas Google en negro y azul con NFC y QR, suministradas por NOMAA"
            width={406}
            height={369}
            fetchPriority="high"
          />
          <div className="lp-container relative">
            <div className="lp-hero-copy lp-rise">
              <div className="lp-eyebrow flex items-center gap-2">
                <MapPin size={13} />
                Desde Cancún, para tu negocio
              </div>
              <h1 className="lp-display mt-5">
                NOMAA<span className="block lp-hero-subtitle">Placas NFC + QR</span>
                <span className="sr-only"> para reseñas de Google y negocios en México</span>
              </h1>
              <p className="mt-6 text-base text-muted-foreground leading-relaxed max-w-md">
                Una placa física para tu mostrador o mesa. Tus clientes la acercan o escanean y
                llegan a tus reseñas de Google, WhatsApp, menú o redes.
              </p>
              <p className="mt-3 text-sm text-muted-foreground leading-relaxed max-w-md">
                Incluye la placa, NFC y QR, y la configuración del destino por el equipo NOMAA.
              </p>
              <div className="mt-8 flex flex-wrap gap-3">
                <Contact context="purchase">Quiero mi placa</Contact>
                <Button asChild variant="outline" className="lp-contact">
                  <a href="#producto">
                    Conoce la placa
                    <Plus size={15} />
                  </a>
                </Button>
              </div>
              <p className="mt-5 text-xs text-muted-foreground">
                <strong className="text-foreground">${commercialPrices.founders} MXN</strong> por
                placa para los primeros {commercialPrices.foundersCustomers} clientes · después $
                {commercialPrices.regular} MXN · sin mensualidades
              </p>
            </div>
          </div>
        </section>
        <section className="lp-strip">
          <div className="lp-container flex flex-wrap justify-between gap-6">
            <span>
              <Nfc size={18} />
              Un toque con NFC
            </span>
            <span>
              <ScanLine size={18} />
              Un escaneo con QR
            </span>
            <span>
              <MessageCircle size={18} />
              Atención directa de NOMAA
            </span>
          </div>
        </section>
        <section id="recorrido-pasos" className="lp-section lp-journey-section" aria-labelledby="recorrido">
          <div className="lp-container">
            <div className="lp-eyebrow">Así de simple</div>
            <h2 id="recorrido" className="lp-h2 mt-4">
              Acerca o escanea.
              <br />
              <em>Tu cliente llega al destino.</em>
            </h2>
            <ol className="lp-journey mt-12">
              <li>
                <div className="lp-journey-visual">
                  <img
                    src={cutout.url}
                    alt="Placa NOMAA con NFC y QR"
                    width={406}
                    height={369}
                    loading="lazy"
                  />
                </div>
                <h3>1 · La placa</h3>
                <p>Colocada en el punto donde tu cliente ya está.</p>
              </li>
              <li>
                <div className="lp-journey-visual">
                  <Smartphone size={44} />
                  <span className="lp-journey-tags">
                    <Nfc size={14} /> Acercar · <ScanLine size={14} /> Escanear
                  </span>
                </div>
                <h3>2 · El teléfono</h3>
                <p>NFC en teléfonos compatibles con la función activada, o QR con la cámara.</p>
              </li>
              <li>
                <div className="lp-journey-visual">
                  <div className="lp-journey-dest">
                    <Star size={18} />
                    <UtensilsCrossed size={18} />
                    <MessageCircle size={18} />
                    <Instagram size={18} />
                  </div>
                </div>
                <h3>3 · El destino</h3>
                <p>Reseñas de Google, menú, WhatsApp o redes sociales.</p>
              </li>
            </ol>
          </div>
        </section>
        <section id="producto" className="lp-section">
          <div className="lp-container grid gap-12 lg:grid-cols-2 items-center">
            <figure className="lp-product-photo">
              <img
                src={real.url}
                alt="Fotografías reales de placas de reseñas Google, negras y azules, con lectura NFC y código QR"
                width={768}
                height={768}
                loading="lazy"
              />
              <figcaption>Placas físicas · NFC + QR</figcaption>
            </figure>
            <div>
              <div className="lp-eyebrow">01 / Una conexión tangible</div>
              <h2 className="lp-h2 mt-4">
                Una placa.
                <br />
                <em>Tu siguiente conexión.</em>
              </h2>
              <p className="mt-6 text-muted-foreground leading-relaxed">
                NOMAA conecta el espacio de tu negocio con el destino digital que elijas: reseñas,
                contacto, menú y más.
              </p>
              <dl className="mt-8 space-y-5">
                <div className="lp-product-detail">
                  <Nfc />
                  <div>
                    <dt>Acercar</dt>
                    <dd>Lectura NFC en teléfonos compatibles, con la función activada.</dd>
                  </div>
                </div>
                <div className="lp-product-detail">
                  <ScanLine />
                  <div>
                    <dt>Escanear</dt>
                    <dd>Acceso mediante el QR con la cámara del teléfono.</dd>
                  </div>
                </div>
                <div className="lp-product-detail">
                  <MessageCircle />
                  <div>
                    <dt>Solicitar un cambio</dt>
                    <dd>El equipo configura el nuevo destino. Tú conservas la placa.</dd>
                  </div>
                </div>
              </dl>
              <div className="mt-8">
                <Contact context="how" outline>
                  Consultar cómo funciona
                </Contact>
              </div>
            </div>
          </div>
        </section>
        <section id="posibilidades" className="lp-section lp-soft">
          <div className="lp-container">
            <div className="lp-eyebrow">02 / Elige tu destino</div>
            <div className="flex flex-wrap items-end justify-between gap-6">
              <h2 className="lp-h2 mt-4">
                Tu negocio.
                <br />
                <em>Más cerca de tus clientes.</em>
              </h2>
              <p className="max-w-sm text-sm text-muted-foreground leading-relaxed">
                Restaurantes, hoteles, comercios y profesionales: una conexión que se adapta a lo
                que necesitas compartir.
              </p>
            </div>
            <div className="lp-destinations mt-12">
              {destinations.map((d) => (
                <article key={d.title}>
                  <d.icon className="text-primary" size={22} />
                  <h3 className="mt-5 font-semibold">{d.title}</h3>
                  <p className="mt-2 text-sm text-muted-foreground leading-relaxed">{d.text}</p>
                </article>
              ))}
            </div>
            <p className="mt-6 text-xs text-muted-foreground">
              Facilitamos el acceso a opiniones honestas; no ofrecemos reseñas incentivadas ni
              resultados garantizados.
            </p>
          </div>
        </section>
        <section className="lp-section" aria-labelledby="contextos">
          <div className="lp-container">
            <div className="lp-eyebrow">En tu negocio</div>
            <h2 id="contextos" className="lp-h2 mt-4">
              Donde tu cliente
              <br />
              <em>ya está.</em>
            </h2>
            <div className="lp-contexts mt-12">
              <figure>
                <div className="lp-scene lp-scene-counter">
                  <img
                    src={cutout.url}
                    alt="Ejemplo ilustrativo: placa NOMAA sobre un mostrador"
                    width={406}
                    height={369}
                    loading="lazy"
                  />
                </div>
                <figcaption>
                  <Store size={18} />
                  <div>
                    <strong>En el mostrador</strong>
                    <span>
                      Al pagar o terminar la atención, invita a dejar una opinión honesta en Google.
                    </span>
                  </div>
                </figcaption>
              </figure>
              <figure>
                <div className="lp-scene lp-scene-table">
                  <img
                    src={cutout.url}
                    alt="Ejemplo ilustrativo: placa NOMAA sobre una mesa de restaurante"
                    width={406}
                    height={369}
                    loading="lazy"
                  />
                </div>
                <figcaption>
                  <Coffee size={18} />
                  <div>
                    <strong>En la mesa</strong>
                    <span>Acceso al menú digital, WhatsApp o redes sociales del restaurante.</span>
                  </div>
                </figcaption>
              </figure>
            </div>
            <p className="mt-6 text-xs text-muted-foreground">
              Composiciones ilustrativas con la placa real. Si necesitas cambiar el destino, el
              equipo NOMAA lo configura por ti.
            </p>
          </div>
        </section>
        <section id="como-funciona" className="lp-section">
          <div className="lp-container">
            <div className="lp-eyebrow">03 / Del primer mensaje a tu negocio</div>
            <h2 className="lp-h2 mt-4">
              Nosotros configuramos.
              <br />
              <em>Tú conectas.</em>
            </h2>
            <ol className="lp-steps mt-12">
              {[
                ["Hablemos", "Cuéntanos sobre tu negocio por WhatsApp."],
                ["Elige el destino", "Compártenos el enlace que quieres conectar."],
                ["Coordinamos tu compra", "Confirmamos disponibilidad y detalles contigo."],
                ["Recibe y conecta", "El equipo prepara la configuración inicial de tu placa."],
              ].map(([title, text], i) => (
                <li key={title}>
                  <span className="font-mono text-sm text-primary">0{i + 1}</span>
                  <h3 className="mt-7 font-semibold text-lg">{title}</h3>
                  <p className="mt-2 text-sm text-muted-foreground leading-relaxed">{text}</p>
                </li>
              ))}
            </ol>
          </div>
        </section>
        <section id="precios" className="lp-section lp-soft">
          <div className="lp-container">
            <div className="lp-eyebrow">04 / Tu primera placa NOMAA</div>
            <div className="grid gap-12 lg:grid-cols-[1fr_1.1fr] mt-4">
              <div>
                <h2 className="lp-h2">
                  Comienza hoy.
                  <br />
                  <em>Con atención cercana.</em>
                </h2>
                <p className="mt-6 text-muted-foreground leading-relaxed max-w-md">
                  Cada compra incluye una placa física, acceso NFC y QR, configuración inicial y
                  acompañamiento del equipo NOMAA.
                </p>
                <ul className="mt-8 space-y-3 text-sm">
                  {[
                    "Configuración del destino que elijas",
                    "Solicitudes de cambio atendidas por el equipo",
                    "Atención y seguimiento directo",
                  ].map((text) => (
                    <li className="flex gap-3" key={text}>
                      <Check size={16} className="text-primary shrink-0" />
                      {text}
                    </li>
                  ))}
                </ul>
              </div>
              <div className="lp-price-grid">
                <article className="lp-price lp-founder">
                  <span className="lp-eyebrow">Oferta vigente / Fundadores</span>
                  <h3 className="mt-4 text-xl font-semibold">
                    Primeros {commercialPrices.foundersCustomers} clientes
                  </h3>
                  <p className="lp-price-number mt-5">
                    ${commercialPrices.founders}
                    <span> MXN</span>
                  </p>
                  <p className="text-sm text-muted-foreground mt-1">por placa</p>
                  <p className="mt-6 text-sm text-muted-foreground leading-relaxed">
                    Conserva tu precio especial en compras futuras dentro de la oferta de
                    fundadores.
                  </p>
                  <div className="mt-7">
                    <Contact context="founders">Me interesa la oferta</Contact>
                  </div>
                </article>
                <article className="lp-price">
                  <span className="lp-eyebrow">Precio posterior</span>
                  <p className="mt-4 font-semibold">Nuevos clientes</p>
                  <p className="lp-price-number mt-4">
                    ${commercialPrices.regular}
                    <span> MXN</span>
                  </p>
                  <p className="text-sm text-muted-foreground mt-1">
                    por placa, después de la oferta inicial
                  </p>
                </article>
              </div>
            </div>
          </div>
        </section>
        <section className="lp-section">
          <div className="lp-container grid gap-8 lg:grid-cols-2">
            <div>
              <div className="lp-eyebrow">05 / Conserva la placa</div>
              <h2 className="lp-h2 mt-4">
                Tu destino puede cambiar.
                <br />
                <em>Nuestra atención continúa.</em>
              </h2>
            </div>
            <div>
              <p className="text-muted-foreground leading-relaxed">
                ¿Ahora necesitas conectar un menú, WhatsApp u otro enlace? Solicita el cambio por
                WhatsApp o llamada. Nuestro equipo se encarga de la configuración, sin reemplazar tu
                QR ni reprogramar la placa.
              </p>
              <div className="mt-7">
                <Contact context="change" outline>
                  Solicitar cambio de destino
                </Contact>
              </div>
            </div>
          </div>
        </section>
        <section id="preguntas" className="lp-section border-t border-border">
          <div className="lp-container grid gap-10 lg:grid-cols-[.7fr_1.3fr]">
            <div>
              <div className="lp-eyebrow">06 / Antes de conectar</div>
              <h2 className="lp-h2 mt-4">
                Preguntas
                <br />
                <em>frecuentes.</em>
              </h2>
            </div>
            <Accordion type="single" collapsible>
              {questions.map(([q, a], index) => (
                <AccordionItem value={String(index)} key={q}>
                  <AccordionTrigger className="text-left text-base py-6">{q}</AccordionTrigger>
                  <AccordionContent className="text-sm text-muted-foreground leading-relaxed pb-6">
                    {a}
                  </AccordionContent>
                </AccordionItem>
              ))}
            </Accordion>
          </div>
        </section>
        <section id="contacto" className="lp-section lp-soft">
          <div className="lp-container flex flex-wrap items-center justify-between gap-8">
            <div>
              <div className="lp-eyebrow">Desde Cancún</div>
              <h2 className="lp-h2 mt-4">
                Tu negocio, conectado.
                <br />
                <em>Hablemos.</em>
              </h2>
            </div>
            <Contact>Solicitar información</Contact>
          </div>
        </section>
      </main>
      {commercialContactUrl("purchase") ? (
        <div className="lp-mobile-cta md:hidden">
          <a href={commercialContactUrl("purchase")!} target="_blank" rel="noopener noreferrer">
            <MessageCircle size={18} />
            Solicitar mi placa por WhatsApp
          </a>
        </div>
      ) : null}
      <footer className="lp-container py-10">
        <div className="flex flex-wrap justify-between gap-8">
          <div>
            <Wordmark />
            <p className="mt-4 text-sm text-muted-foreground">Placas NFC + QR para negocios.</p>
          </div>
          <nav
            aria-label="Pie de página"
            className="flex flex-wrap items-start gap-6 text-sm text-muted-foreground"
          >
            {nav.map(([label, href]) => (
              <a href={href} key={href}>
                {label}
              </a>
            ))}
          </nav>
        </div>
        <div className="mt-8 border-t border-border pt-6 flex flex-wrap justify-between gap-4 text-xs text-muted-foreground">
          <span>© 2026 NOMAA · Powered by Aponte's Tech</span>
          <Link to="/admin">Acceso interno</Link>
        </div>
      </footer>
    </div>
  );
}
