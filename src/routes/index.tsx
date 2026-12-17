import { useEffect, useRef, useState, type PointerEvent, type ReactNode } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { AmenityReel, LoopFilm } from "@/components/amenity-reel";
import { EveriaBar } from "@/components/everia-bar";
import { EveriaCalc } from "@/components/everia-calc";
import { WhatsAppFab } from "@/components/whatsapp-fab";
import { lots, pesos, priceFrom } from "@/lib/everia";
import { watchLotStatuses } from "@/lib/everia-status";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Everia · Lotes en Tauramena" },
      {
        name: "description",
        content:
          "Everia, vereda El Jagüito, Tauramena, junto al Arca de Noé. Lotes desde $17.000.000. Grupo Inmobiliario Horizonte S.A.S.",
      },
    ],
  }),
  component: Landing,
});

const MAPA = "https://www.google.com/maps/search/?api=1&query=5.06085,-72.74523";
const ARCA = "https://www.google.com/maps/search/?api=1&query=5.057874,-72.748330";
const PUEBLO = "https://www.google.com/maps/search/?api=1&query=5.021703,-72.745054";

const CLIPS = [
  { src: "/everia/clips/predio.mp4", label: "El predio, las vías y la sabana" },
  { src: "/everia/clips/piramides.mp4", label: "Pirámides del Arca de Noé" },
  { src: "/everia/clips/arca.mp4", label: "El Arca y el casco de Tauramena" },
] as const;

const amenities = [
  ["🛣️", "Vías de 12 m", "Corredores internos ya trazados. El avance declarado de vías es del 70%."],
  ["⚡", "Red eléctrica", "Ya está en el predio. Es el servicio que hoy se puede mostrar como hecho."],
  ["🚪", "Portería", "Ingreso controlado del conjunto, sobre la vía de acceso."],
  ["🏊", "Piscina", "Zona húmeda del proyecto. El render es una lectura, no la obra de hoy."],
  ["🎉", "Salón social", "Cubierta para encuentro. Misma regla: es del proyecto, no de la obra actual."],
  ["🍖", "Zona BBQ", "Junto al salón. Fuego y mesa, no un kiosco improvisado."],
  ["⚽", "Canchas", "El material de venta menciona canchas. El número exacto no se publica hasta que quede uno solo."],
  ["🛝", "Parques infantiles", "Misma cautela: hay parque en el proyecto; el conteo se confirma antes de pautarlo."],
  ["🌿", "Zonas verdes", "Cerca del 40% del predio queda en verde, cesión y equipamiento."],
  ["💧", "Acueducto", "Pozo profundo del proyecto. No se anuncia como red municipal ya conectada."],
  ["🔥", "Red de gas", "Prevista en el proyecto. No se dice que la tubería ya esté en cada lote."],
  ["📐", "EOT y norma", "El lote se entrega con la norma del municipio. La construcción espera la entrega total."],
] as const;

const libres = lots.filter((lot) => lot.precio && !lot.vendido).length;

function useScrollY() {
  const [y, setY] = useState(0);
  useEffect(() => {
    const onScroll = () => setY(window.scrollY);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);
  return y;
}

function useReveal() {
  useEffect(() => {
    const nodes = document.querySelectorAll("[data-reveal]");
    const io = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) entry.target.classList.add("is-in");
        }
      },
      { threshold: 0.16 },
    );
    nodes.forEach((node) => io.observe(node));
    return () => io.disconnect();
  }, []);
}

function FieldDust() {
  return (
    <>
      <span className="everia-haze" aria-hidden />
      <span className="everia-motes" aria-hidden />
    </>
  );
}

function LocationPoster() {
  const ref = useRef<HTMLElement>(null);
  const tilt = (event: PointerEvent<HTMLElement>) => {
    const el = ref.current;
    if (!el) return;
    const box = el.getBoundingClientRect();
    const px = (event.clientX - box.left) / box.width - 0.5;
    const py = (event.clientY - box.top) / box.height - 0.5;
    el.style.transform = `rotateX(${(-py * 3.2).toFixed(2)}deg) rotateY(${(px * 4).toFixed(2)}deg)`;
  };
  return (
    <figure
      ref={ref}
      className="everia-poster relative overflow-hidden bg-ink"
      onPointerMove={tilt}
      onPointerLeave={() => {
        if (ref.current) ref.current.style.transform = "";
      }}
    >
      <img
        src="/everia/vida/aereo-ubicacion.jpg"
        alt="Vista aérea completa de Everia, vereda El Jagüito, junto al Arca de Noé"
        className="block h-auto w-full"
      />
      <FieldDust />
    </figure>
  );
}

function QuietClip({ src, className, active }: { src: string; className?: string; active: boolean }) {
  const ref = useRef<HTMLVideoElement>(null);
  useEffect(() => {
    const video = ref.current;
    if (!video) return;
    video.muted = true;
    video.defaultMuted = true;
    if (active) void video.play().catch(() => {});
    else video.pause();
  }, [src, active]);
  return (
    <video
      ref={ref}
      src={src}
      muted
      loop
      autoPlay={active}
      playsInline
      controls={false}
      controlsList="nodownload nofullscreen noremoteplayback"
      disablePictureInPicture
      disableRemotePlayback
      preload={active ? "auto" : "metadata"}
      onContextMenu={(event) => event.preventDefault()}
      className={className}
    />
  );
}

function HeroFilm() {
  const [index, setIndex] = useState(0);
  useEffect(() => {
    const timer = window.setInterval(() => setIndex((value) => (value + 1) % CLIPS.length), 9000);
    return () => window.clearInterval(timer);
  }, []);
  const clip = CLIPS[index];
  return (
    <div className="absolute inset-0" onContextMenu={(event) => event.preventDefault()}>
      {CLIPS.map((item, i) => (
        <QuietClip
          key={item.src}
          src={item.src}
          active={i === index}
          className={`absolute inset-0 h-full w-full object-cover transition-opacity duration-1000 ${
            i === index ? "opacity-100" : "pointer-events-none opacity-0"
          }`}
        />
      ))}
      <p className="absolute right-4 bottom-4 z-[1] text-[11px] tracking-[0.18em] text-sheet/80 uppercase">
        {clip.label}
      </p>
    </div>
  );
}

function Doc({ href, title, children }: { href: string; title: string; children: ReactNode }) {
  const [open, setOpen] = useState(false);
  return (
    <article className="border-t border-line py-8" data-reveal>
      <h3 className="font-display text-4xl leading-none">{title}</h3>
      <div className="mt-3 max-w-2xl text-soft">{children}</div>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="mt-5 rounded-full border border-ink px-5 py-3 text-sm"
      >
        Leer documento
      </button>
      {open ? (
        <div className="fixed inset-0 z-[80] flex flex-col bg-ink/80 p-3 md:p-8" role="dialog" aria-modal="true">
          <div className="mb-3 flex items-center justify-between gap-3 text-sheet">
            <p className="font-display text-2xl">{title}</p>
            <button type="button" onClick={() => setOpen(false)} className="rounded-full bg-sheet px-4 py-2 text-sm text-ink">
              Cerrar
            </button>
          </div>
          <iframe title={title} src={href} className="min-h-0 w-full flex-1 bg-sheet" />
        </div>
      ) : null}
    </article>
  );
}

function Landing() {
  const scrollY = useScrollY();
  const [pricedFree, setPricedFree] = useState(libres);
  useReveal();
  useEffect(() => {
    return watchLotStatuses((rows) => {
      const sold = new Map(rows.map((row) => [row.lot_id, row.vendido]));
      setPricedFree(
        lots.filter((lot) => {
          if (!lot.precio) return false;
          const flag = sold.has(lot.id) ? sold.get(lot.id) : lot.vendido;
          return !flag;
        }).length,
      );
    });
  }, []);

  useEffect(() => {
    const audio = new Audio("/everia/narracion.mp3");
    audio.loop = false;
    audio.preload = "auto";
    let stopped = false;
    let started = false;
    const start = () => {
      if (stopped || started) return;
      started = true;
      void audio.play().then(() => {
        window.removeEventListener("pointerdown", start, true);
      }).catch(() => {
        started = false;
      });
    };
    start();
    window.addEventListener("pointerdown", start, true);
    return () => {
      stopped = true;
      audio.pause();
      window.removeEventListener("pointerdown", start, true);
    };
  }, []);

  return (
    <div className="relative z-[2] [&_dd]:hyphens-auto [&_dd]:text-justify [&_p]:hyphens-auto [&_p]:text-justify">
      <WhatsAppFab />
      <EveriaBar here="proyecto" tone="overlay" />

      <section className="relative min-h-svh overflow-hidden bg-ink text-sheet">
        <div
          className="absolute top-[-10%] left-0 h-[120%] w-full"
          style={{ transform: `translate3d(0, ${scrollY * 0.32}px, 0)` }}
        >
          <HeroFilm />
        </div>
        <div className="everia-hero-shade pointer-events-none absolute inset-0" />
        <div className="relative z-[1] mx-auto flex min-h-svh max-w-6xl flex-col justify-end px-5 pt-28 pb-14 md:px-8 md:pb-20">
          <p className="text-xs tracking-[0.32em] text-[#e7d3ae] uppercase">Everia</p>
          <h1 className="font-display mt-3 max-w-4xl text-[2.55rem] leading-[1.02] md:text-6xl lg:text-7xl">
            Lotes en la vereda El Jagüito, Tauramena, al lado del Arca de Noé.
          </h1>
          <p className="mt-5 text-xl text-sheet/90 md:text-2xl">Desde {pesos(priceFrom)}.</p>
          <div className="mt-7 flex flex-wrap gap-3">
            <Link to="/everia" className="rounded-full bg-sheet px-5 py-3 text-sm text-ink">
              Ver el plano
            </Link>
            <Link to="/tour" className="rounded-full border border-sheet/70 px-5 py-3 text-sm text-sheet">
              Entrar al tour
            </Link>
          </div>
          <p className="mt-8 max-w-xl text-sm text-sheet/70">
            Grupo Inmobiliario Horizonte S.A.S. · NIT 902.008.046-7
          </p>
        </div>
      </section>

      <section id="ubicacion" className="mx-auto max-w-6xl px-5 py-16 md:px-8 md:py-24">
        <p className="text-xs tracking-[0.22em] text-gold uppercase" data-reveal>
          📍 1 · Ubicación
        </p>
        <h2 className="font-display mt-3 max-w-3xl text-4xl leading-none md:text-6xl" data-reveal>
          Al lado del Arca.
        </h2>
        <p className="mt-5 max-w-2xl text-lg text-soft" data-reveal>
          Everia está en la vereda El Jagüito, municipio de Tauramena, Casanare. El predio queda junto al parque Arca de Noé. El casco urbano queda al sur, por la misma vía.
        </p>
        <figure className="everia-frame relative mt-8 overflow-hidden bg-ink" data-reveal>
          <LoopFilm src="/everia/clips/tauramena.mp4" className="aspect-video w-full object-cover" />
          <figcaption className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-ink/80 to-transparent px-4 py-4 text-[11px] tracking-[0.18em] text-sheet uppercase">
            De Tauramena al predio, junto al Arca
          </figcaption>
        </figure>
        <div className="mt-4" data-reveal>
          <LocationPoster />
        </div>
        <div className="mt-6 flex flex-wrap gap-x-5 gap-y-2 text-sm">
          <a href={MAPA} target="_blank" rel="noreferrer" className="underline decoration-gold underline-offset-4">
            Mapa del predio
          </a>
          <a href={ARCA} target="_blank" rel="noreferrer" className="underline decoration-gold underline-offset-4">
            Mapa del Arca de Noé
          </a>
          <a href={PUEBLO} target="_blank" rel="noreferrer" className="underline decoration-gold underline-offset-4">
            Mapa del casco de Tauramena
          </a>
        </div>
        <Link to="/tour" className="mt-8 inline-flex rounded-full bg-pine px-5 py-3 text-sm text-sheet">
          Entrar al tour del terreno
        </Link>
      </section>

      <section id="precio" className="bg-ink text-sheet">
        <div className="mx-auto grid max-w-6xl gap-10 px-5 py-16 md:px-8 md:py-24 lg:grid-cols-[1.05fr_0.95fr] lg:items-start">
          <div>
            <p className="text-xs tracking-[0.22em] text-[#e7d3ae] uppercase">💰 2 · Precio</p>
            <h2 className="font-display mt-3 text-5xl leading-none md:text-7xl">Desde {pesos(priceFrom)}.</h2>
            <p className="mt-6 max-w-xl text-lg text-sheet/85">
              Hay lote de 8 × 18 cerca de {pesos(17_000_000)}. Las medidas de conversación son 10 × 18 desde {pesos(22_000_000)}, 10 × 20 desde {pesos(24_500_000)} y 19 × 19 desde {pesos(45_000_000)}. Cada polígono del plano tiene su área y su precio.
            </p>
            <div className="mt-8 space-y-4 text-lg">
              <p>Separación: {pesos(1_000_000)}. Ese millón ya va dentro de la inicial. No se cobra aparte.</p>
              <p>Inicial: 20% del valor. En la calculadora, junto al porcentaje, aparece ese valor en pesos y se mueve con la barra.</p>
              <p>El millón hace parte de ese 20%. En 30 días se termina de pagar lo que falta de la inicial.</p>
              <p>El resto del precio va hasta 36 cuotas, sin interés. El precio del lote no cambia.</p>
            </div>
            <p className="mt-8 text-sheet/70">
              {pricedFree} lotes con precio siguen libres en la memoria del plano.
            </p>
            <Link to="/everia" className="mt-8 inline-flex rounded-full bg-sheet px-5 py-3 text-sm text-ink">
              Ver cada lote en el plano
            </Link>
          </div>
          <EveriaCalc />
        </div>
      </section>

      <section id="respaldo" className="mx-auto max-w-6xl px-5 py-16 md:px-8 md:py-24">
        <p className="text-xs tracking-[0.22em] text-gold uppercase" data-reveal>
          🏛️ 3 · Respaldo
        </p>
        <h2 className="font-display mt-3 max-w-3xl text-4xl leading-none md:text-6xl" data-reveal>
          Lo que el proyecto entrega.
        </h2>
        <p className="mt-5 max-w-2xl text-lg text-soft" data-reveal>
          Piscina, parque infantil y zona de fogata. Abajo quedan portería, salón y senderos. Siguen siendo renders del proyecto, no la obra de hoy.
        </p>
        <AmenityReel />
        <ul className="mt-10 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {amenities.map(([emoji, title, text]) => (
            <li key={title} className="everia-card border border-line bg-sheet p-4" data-reveal>
              <span className="text-2xl" aria-hidden>
                {emoji}
              </span>
              <h3 className="font-display mt-2 text-2xl leading-none">{title}</h3>
              <p className="mt-2 text-sm text-soft">{text}</p>
            </li>
          ))}
        </ul>
      </section>

      <section id="escritura" className="border-t border-line bg-foam">
        <div className="mx-auto max-w-6xl px-5 py-16 md:px-8 md:py-24">
          <p className="text-xs tracking-[0.22em] text-pine uppercase">✍️ Escritura y obra</p>
          <h2 className="font-display mt-3 max-w-3xl text-4xl leading-none md:text-6xl">Directo, y la obra espera la entrega.</h2>
          <div className="mt-8 grid gap-6 md:grid-cols-3">
            <p>
              La escritura es al porcentaje, directo con Grupo Inmobiliario Horizonte S.A.S. No hay intermediario entre el comprador y la inmobiliaria.
            </p>
            <p>
              La construcción solo se autoriza después de la entrega total del lote. Antes de eso no hay obra en el predio del comprador.
            </p>
            <p>No se permiten cerramientos de lona ni de teja. El cerramiento es de mampostería o de seto.</p>
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-5 py-16 md:px-8 md:py-20">
        <p className="text-xs tracking-[0.22em] text-gold uppercase">Preguntas que se responden igual siempre</p>
        <div className="mt-6">
          <article className="border-t border-line py-6">
            <h3 className="font-display text-2xl md:text-3xl">¿La separación de un millón es el 20%?</h3>
            <p className="mt-3 max-w-3xl text-soft">
              No. El millón hace parte del 20%, no va aparte y tampoco es el 20% completo. Se aparta con {pesos(1_000_000)} y, dentro de los 30 días, se paga lo que falta de esa inicial. Lo financiado es el precio menos la inicial. Separación, saldo de la inicial y cuotas suman el precio del lote. No hay cobros adicionales.
            </p>
          </article>
          <article className="border-t border-line py-6">
            <h3 className="font-display text-2xl md:text-3xl">¿Las cuotas tienen interés?</h3>
            <p className="mt-3 max-w-3xl text-soft">
              No. Después de la inicial, el saldo se reparte hasta en 36 cuotas, sin interés. Subir la inicial o bajar el número de cuotas no cambia el precio del lote.
            </p>
          </article>
          <article className="border-t border-line py-6">
            <h3 className="font-display text-2xl md:text-3xl">¿Puedo construir apenas separe?</h3>
            <p className="mt-3 max-w-3xl text-soft">
              No. La construcción solo se autoriza después de la entrega total del lote.
            </p>
          </article>
          <article className="border-t border-line py-6">
            <h3 className="font-display text-2xl md:text-3xl">¿Puedo cerrar con lona o teja?</h3>
            <p className="mt-3 max-w-3xl text-soft">
              No. No se permiten cerramientos de lona ni de teja. El cerramiento es de mampostería o de seto.
            </p>
          </article>
          <article className="border-t border-line py-6">
            <h3 className="font-display text-2xl md:text-3xl">¿Quién vende?</h3>
            <p className="mt-3 max-w-3xl text-soft">
              Grupo Inmobiliario Horizonte S.A.S., NIT 902.008.046-7, matrícula 189870 de la Cámara de Comercio de Casanare, renovada en 2026. Gerente Jonathan Alexander Pérez Cárdenas. Subgerente Laura Marcela Torres Camacho. La escritura es al porcentaje, directo con la inmobiliaria.
            </p>
          </article>
        </div>
      </section>

      <section id="documentos" className="border-t border-line bg-paper">
        <div className="mx-auto max-w-6xl px-5 py-16 md:px-8 md:py-20">
          <p className="text-xs tracking-[0.22em] text-gold uppercase">📄 Documentos, solo lectura</p>
          <h2 className="font-display mt-3 text-4xl leading-none md:text-6xl">Cámara, RUT, banco y la resolución.</h2>
          <p className="mt-4 max-w-2xl text-soft">
            Cuatro piezas para leer. La disponibilidad no está en un PDF: está en el plano.
          </p>
          <Doc href="/everia/legal/parcelacion.pdf" title="Resolución de parcelación">
            <p>
              Resolución 191 del 22 de mayo de 2026. La Alcaldía de Tauramena aprueba la licencia de parcelación del predio Everia, vereda El Jagüito.
            </p>
          </Doc>
          <Doc href="/everia/legal/camara.pdf" title="Cámara de Comercio">
            <p>
              Existencia y representación de Grupo Inmobiliario Horizonte S.A.S. Matrícula 189870, Cámara de Comercio de Casanare, renovada en 2026.
            </p>
          </Doc>
          <Doc href="/everia/legal/rut.pdf" title="RUT">
            <p>Identificación tributaria de la sociedad. NIT 902.008.046-7.</p>
          </Doc>
          <Doc href="/everia/legal/bancolombia.pdf" title="Bancolombia">
            <p>
              Cuenta de ahorros persona jurídica, abierta el 19 de noviembre de 2025, certificada activa el 2 de julio de 2026.
            </p>
          </Doc>
          <article className="border-t border-line py-8" data-reveal>
            <h3 className="font-display text-4xl leading-none">Disponibilidad</h3>
            <p className="mt-3 max-w-2xl text-soft">
              Manzanas, cesión de zona verde, cesión de equipamiento, portería, piscina, salón y el estado de cada lote se leen en el plano interactivo. Ese plano es el registro vigente.
            </p>
            <Link to="/everia" className="mt-5 inline-flex rounded-full bg-ink px-5 py-3 text-sm text-sheet">
              Ver disponibilidad en el plano
            </Link>
          </article>
        </div>
      </section>

      <section className="relative min-h-[78vh] overflow-hidden bg-ink text-sheet">
        <img
          src="/everia/vida/acceso.jpg"
          alt=""
          className="absolute top-[-12%] left-0 h-[124%] w-full object-cover"
          style={{ transform: `translate3d(0, ${scrollY * 0.08}px, 0)` }}
        />
        <div className="everia-hero-shade pointer-events-none absolute inset-0" />
        <div className="relative z-[1] mx-auto flex min-h-[78vh] max-w-6xl flex-col justify-end px-5 py-16 md:px-8">
          <img src="/everia/marca.jpg" alt="Everia" className="everia-mark h-16 w-auto max-w-full shrink-0 self-start object-contain bg-white px-2 py-1" />
          <h2 className="font-display mt-6 max-w-xl text-5xl leading-none md:text-7xl">El lote se mira en el plano.</h2>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link to="/tour" className="rounded-full bg-sheet px-5 py-3 text-sm text-ink">
              Entrar al tour
            </Link>
            <Link to="/everia" className="rounded-full border border-sheet/70 px-5 py-3 text-sm">
              Abrir el plano
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}
