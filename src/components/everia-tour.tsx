import { Link } from "@tanstack/react-router";
import { useEffect, useMemo, useRef, useState, type PointerEvent as ReactPointerEvent } from "react";
import { lotLabel, lots, pesos, type Lot } from "@/lib/everia";
import { setLotStatus, watchLotStatuses } from "@/lib/everia-status";
import { LotBreakdown } from "@/components/everia-calc";
import { SaleTokenForm, useSaleToken } from "@/components/sale-token";
import { WhatsAppFab } from "@/components/whatsapp-fab";
import { EveriaWorld, type Pose, type TourMode } from "@/tour/world";

function findLots(query: string) {
  const q = query.trim().toLowerCase();
  if (!q) return [];
  const m = q.match(/([0-9]+[a-z]?)\s*[-–]?\s*(?:lote\s*)?(\d+)/i);
  if (m && /[a-z]|mz|manzana|lote|\s|-/.test(q)) {
    const mz = m[1].toLowerCase();
    const n = Number(m[2]);
    const exact = lots.filter((lot) => lot.mz.toLowerCase() === mz && lot.n === n);
    if (exact.length) return exact;
  }
  return lots
    .filter((lot) => {
      const label = `${lot.mz} ${lot.n} ${lot.mz}-${lot.n}`.toLowerCase();
      return label.includes(q.replace("mz", "").replace("lote", "").trim()) || label.includes(q);
    })
    .slice(0, 6);
}

export function EveriaTour() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const worldRef = useRef<EveriaWorld | null>(null);
  const labelRef = useRef<HTMLDivElement>(null);
  const miniRef = useRef<HTMLCanvasElement>(null);
  const compassRef = useRef<HTMLDivElement>(null);
  const pins = useRef(new Map<string, HTMLButtonElement>());
  const miniAt = useRef(0);
  const modeRef = useRef<TourMode>("vuelo");
  const [mode, setMode] = useState<TourMode>("vuelo");
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState("");
  const [selected, setSelected] = useState<Lot | null>(null);
  const [overrides, setOverrides] = useState<Record<string, boolean>>({});
  const [query, setQuery] = useState("");
  const [hint, setHint] = useState(true);
  const pending = useRef(new Set<string>());
  const { token, msg, submit, ready: tokenReady } = useSaleToken();

  const soldOf = (lot: Lot) => (lot.id in overrides ? overrides[lot.id] : lot.vendido);

  const counts = useMemo(() => {
    let sold = 0;
    for (const lot of lots) if (soldOf(lot)) sold++;
    return { sold, free: lots.length - sold };
  }, [overrides]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    let dead = false;
    const worldP = EveriaWorld.mount(canvas);
    worldP
      .then((world) => {
        if (dead) {
          world.dispose();
          return;
        }
        worldRef.current = world;
        world.onSelect = (id) => {
          setSelected(id ? (lots.find((lot) => lot.id === id) ?? null) : null);
          setHint(false);
        };
        world.onLabels = (list) => paintPins(list);
        world.onFrame = (pose) => {
          const now = performance.now();
          if (now - miniAt.current > 120) {
            miniAt.current = now;
            paintMini(pose);
          }
          if (compassRef.current) {
            const ang = pose.mode === "suelo" ? pose.yaw : pose.heading;
            compassRef.current.style.transform = `rotate(${ang}rad)`;
          }
          if (pose.mode !== modeRef.current) {
            modeRef.current = pose.mode;
            setMode(pose.mode);
          }
        };
        setReady(true);
      })
      .catch((err: unknown) => {
        if (!dead) setFailed(err instanceof Error ? err.message : "No pude abrir el terreno");
      });
    return () => {
      dead = true;
      worldRef.current?.dispose();
      worldRef.current = null;
    };
  }, []);

  useEffect(() => {
    if (!ready) return;
    return watchLotStatuses((rows) => {
      const next: Record<string, boolean> = {};
      for (const row of rows) {
        if (pending.current.has(row.lot_id)) continue;
        next[row.lot_id] = row.vendido;
        worldRef.current?.setSold(row.lot_id, row.vendido);
      }
      setOverrides((prev) => {
        let same = Object.keys(next).length === Object.keys(prev).length;
        if (same) {
          for (const id in next) {
            if (prev[id] !== next[id]) {
              same = false;
              break;
            }
          }
        }
        return same ? prev : { ...prev, ...next };
      });
    });
  }, [ready]);

  function paintPins(list: { id: string; text: string; x: number; y: number; sold: boolean; on: boolean }[]) {
    const root = labelRef.current;
    if (!root) return;
    const keep = new Set(list.map((pin) => pin.id));
    for (const [id, el] of pins.current) {
      if (!keep.has(id)) {
        el.remove();
        pins.current.delete(id);
      }
    }
    for (const pin of list) {
      let el = pins.current.get(pin.id);
      if (!el) {
        el = document.createElement("button");
        el.type = "button";
        el.className =
          "pointer-events-auto absolute -translate-x-1/2 -translate-y-full rounded-full px-2.5 py-1 text-[11px] whitespace-nowrap shadow-lg";
        el.addEventListener("pointerdown", (event) => event.stopPropagation());
        el.addEventListener("click", () => worldRef.current?.focus(el?.dataset.id || ""));
        root.appendChild(el);
        pins.current.set(pin.id, el);
      }
      el.dataset.id = pin.id;
      el.textContent = pin.text;
      el.style.left = `${pin.x}px`;
      el.style.top = `${pin.y}px`;
      el.style.background = pin.sold ? "#9d2c22" : pin.on ? "#171513" : "rgba(23,21,19,0.78)";
      el.style.color = "#faf7f2";
      el.style.boxShadow = pin.on ? "0 0 0 2px #e7d3ae" : "none";
    }
  }

  function paintMini(pose: Pose) {
    const canvas = miniRef.current;
    const world = worldRef.current;
    if (!canvas || !world) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const w = canvas.width;
    const h = canvas.height;
    const ox = pose.mode === "suelo" ? pose.x : pose.tx;
    const oz = pose.mode === "suelo" ? pose.z : pose.tz;
    const span = pose.mode === "suelo" ? 78 : 780;
    const s = w / span;
    const project = (x: number, z: number) => ({
      px: w / 2 + (x - ox) * s,
      py: h / 2 + (z - oz) * s,
    });
    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = "rgba(20,32,24,0.72)";
    ctx.fillRect(0, 0, w, h);
    for (const poly of world.polys) {
      ctx.beginPath();
      poly.pts.forEach((p, i) => {
        const q = project(p.x, p.z);
        if (i === 0) ctx.moveTo(q.px, q.py);
        else ctx.lineTo(q.px, q.py);
      });
      ctx.closePath();
      ctx.fillStyle = poly.sold() ? "rgba(180,51,42,0.85)" : "rgba(122,168,96,0.9)";
      ctx.fill();
    }
    const here = project(pose.mode === "suelo" ? pose.x : pose.tx, pose.mode === "suelo" ? pose.z : pose.tz);
    const ang = pose.mode === "suelo" ? pose.yaw : pose.heading;
    ctx.save();
    ctx.translate(here.px, here.py);
    ctx.rotate(ang);
    ctx.fillStyle = "#f4efe6";
    ctx.beginPath();
    ctx.moveTo(0, -8);
    ctx.lineTo(5, 6);
    ctx.lineTo(-5, 6);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  async function mark(lot: Lot, vendido: boolean) {
    if (!tokenReady) return;
    setOverrides((prev) => ({ ...prev, [lot.id]: vendido }));
    worldRef.current?.setSold(lot.id, vendido);
    pending.current.add(lot.id);
    try {
      await setLotStatus({ data: { id: lot.id, vendido, token } });
    } catch {
      setOverrides((prev) => ({ ...prev, [lot.id]: !vendido }));
      worldRef.current?.setSold(lot.id, !vendido);
    } finally {
      pending.current.delete(lot.id);
    }
  }

  function changeMode(next: TourMode) {
    modeRef.current = next;
    setMode(next);
    worldRef.current?.setMode(next);
    setHint(false);
  }

  const matches = findLots(query);
  const lot = selected;
  const sold = lot ? soldOf(lot) : false;

  return (
    <div className="relative h-dvh w-full overflow-hidden bg-[#142018] text-[#faf7f2]">
      <canvas ref={canvasRef} className="absolute inset-0 h-full w-full touch-none" />
      <div ref={labelRef} className="pointer-events-none absolute inset-0 z-10" />

      {!ready ? (
        <div className="absolute inset-0 z-20 bg-[#1c3d2c]">
          <div className="absolute inset-0 grid place-items-center px-6 text-center">
            <div>
              <p className="text-xs tracking-[0.28em] text-[#e7d3ae] uppercase">Tauramena · El Jagüito</p>
              <h1 className="font-display mt-3 text-6xl">Everia</h1>
              <p className="mt-3 text-sm text-[#faf7f2]/85">
                {failed || "Abriendo el terreno, las cercas vivas y las vías destapadas…"}
              </p>
            </div>
          </div>
        </div>
      ) : null}

      <header className="absolute inset-x-0 top-0 z-20 flex items-start justify-between gap-2 p-3 md:p-4">
        <div className="min-w-0 rounded-3xl bg-[#171513]/80 px-3 py-2 backdrop-blur-md">
          <img src="/everia/marca.jpg" alt="Everia" className="h-9 w-auto max-w-[8rem] shrink-0 object-contain bg-white px-1" />
        </div>
        <div className="flex flex-wrap items-center justify-end gap-1">
          <div className="flex rounded-full bg-[#171513]/80 p-1 backdrop-blur-md">
            <button
              type="button"
              className={`rounded-full px-3 py-2 text-sm ${mode === "vuelo" ? "bg-[#f4efe6] text-[#171513]" : ""}`}
              onClick={() => changeMode("vuelo")}
            >
              Vuelo
            </button>
            <button
              type="button"
              className={`rounded-full px-3 py-2 text-sm ${mode === "suelo" ? "bg-[#f4efe6] text-[#171513]" : ""}`}
              onClick={() => changeMode("suelo")}
            >
              Calle
            </button>
          </div>
          <Link to="/everia" className="rounded-full bg-[#171513]/80 px-3 py-2 text-sm backdrop-blur-md">
            Plano
          </Link>
          <Link to="/" className="rounded-full bg-[#171513]/80 px-3 py-2 text-sm backdrop-blur-md">
            Proyecto
          </Link>
        </div>
      </header>

      <form
        className="absolute top-20 right-3 left-3 z-20 md:top-4 md:left-1/2 md:w-80 md:-translate-x-1/2"
        onSubmit={(event) => {
          event.preventDefault();
          const hit = matches[0];
          if (!hit) return;
          worldRef.current?.focus(hit.id);
          setQuery("");
          setHint(false);
        }}
      >
        <input
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Buscar mz 12 lote 4"
          className="w-full rounded-full border border-white/10 bg-[#171513]/80 px-4 py-2.5 text-sm outline-none backdrop-blur-md placeholder:text-[#faf7f2]/50"
        />
        {query && matches.length ? (
          <ul className="mt-1 overflow-hidden rounded-2xl bg-[#171513]/95 text-sm">
            {matches.map((item) => (
              <li key={item.id}>
                <button
                  type="button"
                  className="block w-full px-4 py-2 text-left hover:bg-white/10"
                  onClick={() => {
                    worldRef.current?.focus(item.id);
                    setQuery("");
                  }}
                >
                  {lotLabel(item)} · {item.area ? `${item.area} m²` : "—"} · {item.precio ? pesos(item.precio) : "—"}
                </button>
              </li>
            ))}
          </ul>
        ) : null}
      </form>

      <div className="absolute top-36 right-3 z-30 md:top-20">
        <div className="relative">
          <canvas ref={miniRef} width={360} height={360} className="h-28 w-28 rounded-2xl border border-white/15 md:h-40 md:w-40" />
          <div
            ref={compassRef}
            className="pointer-events-none absolute -top-1 left-1/2 -mt-3 -translate-x-1/2 text-[10px] font-semibold text-[#e7d3ae]"
          >
            N
          </div>
        </div>
        <p className="mt-1 text-right text-[10px] tracking-widest text-[#faf7f2]/80 uppercase">
          {counts.free} libres · {counts.sold} vendidos
        </p>
      </div>

      {hint && ready ? (
        <p className="absolute bottom-4 left-4 z-20 w-[min(36rem,calc(100%-6.75rem))] rounded-2xl bg-[#171513]/75 px-4 py-3 text-center text-sm backdrop-blur-md md:left-1/2 md:w-[min(36rem,calc(100%-8rem))] md:-translate-x-1/2">
          {mode === "vuelo"
            ? "El vuelo orbita el loteo y se acerca solo. Arrastra, pellizca o usa las teclas y el recorrido pasa a tus manos."
            : "La calle camina sola por las vías. WASD, las flechas o Mover la detienen. Mirar no la para."}
        </p>
      ) : null}

      {mode === "suelo" ? (
        <>
          <Stick
            className="z-40"
            style={{ left: 12, bottom: 12 }}
            label="Mover"
            kind="move"
            onChange={(x, y) => worldRef.current?.setStick(x, y)}
          />
          <Stick
            className="z-40"
            style={{ right: 12, bottom: 12 }}
            label="Mirar"
            kind="look"
            onChange={(x, y) => worldRef.current?.setLook(x, y)}
          />
        </>
      ) : null}

      {lot ? (
        <aside className="absolute inset-x-0 bottom-0 z-30 max-h-[72dvh] overflow-auto rounded-t-3xl bg-[#faf7f2] pb-32 text-[#171513] shadow-2xl md:inset-x-auto md:top-24 md:right-4 md:bottom-auto md:left-auto md:max-h-[calc(100dvh-7rem)] md:w-[23.5rem] md:rounded-3xl md:pb-2">
          <div className="flex items-start justify-between gap-3 px-4 pt-4">
            <div>
              <p className="text-[10px] tracking-[0.2em] text-[#9a7844] uppercase">{sold ? "Vendido" : "Disponible"}</p>
              <h2 className="font-display text-3xl leading-none">{lotLabel(lot)}</h2>
            </div>
            <button
              type="button"
              className="rounded-full border border-[#ddd4c6] px-3 py-1.5 text-sm"
              onClick={() => {
                worldRef.current?.clearSelection();
                setSelected(null);
              }}
            >
              Cerrar
            </button>
          </div>
          <div className="grid grid-cols-2 gap-px bg-[#ddd4c6] px-0 py-4">
            <div className="bg-[#faf7f2] px-4 py-2">
              <p className="text-[10px] tracking-widest text-[#746b60] uppercase">Área</p>
              <p className="font-display text-3xl">{lot.area ? `${lot.area}` : "—"}</p>
              <p className="text-xs text-[#746b60]">metros cuadrados</p>
            </div>
            <div className="bg-[#faf7f2] px-4 py-2">
              <p className="text-[10px] tracking-widest text-[#746b60] uppercase">Precio</p>
              <p className="font-display text-2xl leading-tight">{lot.precio ? pesos(lot.precio) : "—"}</p>
            </div>
          </div>
          <div className="px-4 pb-1">
            {lot.precio ? (
              <LotBreakdown lot={lot} />
            ) : (
              <p className="text-sm text-[#746b60]">Este lote todavía no tiene precio en el plano.</p>
            )}
            <dl className="mt-4 grid grid-cols-2 gap-x-3 gap-y-2 text-sm">
              <dt className="text-[#746b60]">Medidas</dt>
              <dd>{lot.sides || "—"}</dd>
              <dt className="text-[#746b60]">Ubicación</dt>
              <dd>{lot.ubicacion || "Interior de manzana"}</dd>
            </dl>
          </div>
          <div className="mt-4 grid grid-cols-2 gap-2 px-4">
            <button
              type="button"
              className={`rounded-full px-3 py-3 text-sm ${sold ? "border border-[#ddd4c6]" : "bg-[#243f32] text-[#faf7f2]"}`}
              onClick={() => mark(lot, false)}
            >
              Disponible
            </button>
            <button
              type="button"
              className={`rounded-full px-3 py-3 text-sm ${sold ? "bg-[#9d2c22] text-[#faf7f2]" : "border border-[#ddd4c6]"}`}
              onClick={() => mark(lot, true)}
            >
              Vendido
            </button>
          </div>
          <SaleTokenForm msg={msg} ready={tokenReady} onSubmit={submit} />
        </aside>
      ) : null}
      <WhatsAppFab raised={mode === "suelo"} />
    </div>
  );
}

function Stick({
  className,
  style,
  label,
  kind,
  onChange,
}: {
  className?: string;
  style?: { left?: number; right?: number; bottom?: number };
  label: string;
  kind: "move" | "look";
  onChange: (x: number, y: number) => void;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [knob, setKnob] = useState({ x: 0, y: 0 });
  function setFrom(event: ReactPointerEvent<HTMLDivElement>) {
    const el = ref.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    const x = Math.max(-1, Math.min(1, (event.clientX - (r.left + r.width / 2)) / (r.width * 0.42)));
    const y = Math.max(-1, Math.min(1, (event.clientY - (r.top + r.height / 2)) / (r.height * 0.42)));
    setKnob({ x, y });
    onChange(x, y);
  }
  function release() {
    setKnob({ x: 0, y: 0 });
    onChange(0, 0);
  }
  return (
    <div
      ref={ref}
      className={`absolute z-40 grid h-28 w-28 touch-none place-items-center rounded-full border border-white/30 bg-[#171513]/50 backdrop-blur-sm sm:h-32 sm:w-32 ${className ?? ""}`}
      style={style}
      onPointerDown={(event) => {
        event.stopPropagation();
        event.currentTarget.setPointerCapture(event.pointerId);
        setFrom(event);
      }}
      onPointerMove={(event) => {
        if (event.currentTarget.hasPointerCapture(event.pointerId)) setFrom(event);
      }}
      onPointerUp={release}
      onPointerCancel={release}
    >
      <span
        className="pointer-events-none absolute h-12 w-12 rounded-full bg-[#f4efe6]/90 shadow"
        style={{ transform: `translate(${knob.x * 28}px, ${knob.y * 28}px)` }}
      />
      {kind === "move" ? (
        <svg viewBox="0 0 100 100" className="pointer-events-none absolute inset-2 text-[#f4efe6]" aria-hidden>
          <path d="M50 8 L58 22 H42 Z M50 92 L42 78 H58 Z M8 50 L22 42 V58 Z M92 50 L78 58 V42 Z" fill="currentColor" />
        </svg>
      ) : (
        <svg viewBox="0 0 100 100" className="pointer-events-none absolute inset-3 text-[#e7d3ae]" aria-hidden>
          <circle cx="50" cy="50" r="28" fill="none" stroke="currentColor" strokeWidth="3" />
          <path d="M50 14 V30 M50 70 V86 M14 50 H30 M70 50 H86" stroke="currentColor" strokeWidth="3" />
        </svg>
      )}
      <span className="pointer-events-none relative z-10 text-[10px] font-semibold tracking-widest text-[#171513] uppercase">
        {label}
      </span>
    </div>
  );
}
