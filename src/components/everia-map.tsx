import { useEffect, useMemo, useRef, useState } from "react";
import { EveriaCalc, LotBreakdown } from "@/components/everia-calc";
import { SaleTokenForm, useSaleToken } from "@/components/sale-token";
import { inside, lotLabel, lots, pesos, plan, type Lot } from "@/lib/everia";
import { setLotStatus, watchLotStatuses } from "@/lib/everia-status";

type View = { x: number; y: number; w: number; h: number };
type Filter = "todos" | "libres" | "vendidos";

const HOME: View = { x: 0, y: 0, w: plan.view.w, h: plan.view.h };

function points(poly: number[][]) {
  return poly.map(([x, y]) => `${x},${y}`).join(" ");
}

function focusOf(lot: Lot): View {
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const [x, y] of lot.poly) {
    minX = Math.min(minX, x);
    minY = Math.min(minY, y);
    maxX = Math.max(maxX, x);
    maxY = Math.max(maxY, y);
  }
  const padX = Math.max(40, (maxX - minX) * 1.8);
  const padY = Math.max(40, (maxY - minY) * 1.8);
  return {
    x: minX - padX,
    y: minY - padY,
    w: maxX - minX + padX * 2,
    h: maxY - minY + padY * 2,
  };
}

export function EveriaMap() {
  const svgRef = useRef<SVGSVGElement | null>(null);
  const drag = useRef<{
    x: number;
    y: number;
    view: View;
    moved: boolean;
    pointers: Map<number, { x: number; y: number }>;
    pinch?: number;
  } | null>(null);
  const [view, setView] = useState<View>(HOME);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<Filter>("todos");
  const [overrides, setOverrides] = useState<Record<string, boolean>>({});
  const [saved, setSaved] = useState(false);
  const { token, msg, submit, ready } = useSaleToken();
  const [error, setError] = useState("");
  const pending = useRef(new Set<string>());

  useEffect(() => {
    return watchLotStatuses(
      (rows) => {
        const next: Record<string, boolean> = {};
        for (const row of rows) {
          if (pending.current.has(row.lot_id)) continue;
          next[row.lot_id] = row.vendido;
        }
        setOverrides((prev) => ({ ...prev, ...next }));
        setSaved(true);
        setError("");
      },
      () => setError("No pude leer la memoria de vendidos. El plano muestra el PDF."),
    );
  }, []);

  const soldOf = (lot: Lot) => (lot.id in overrides ? overrides[lot.id] : lot.vendido);
  const selected = lots.find((lot) => lot.id === selectedId) ?? null;

  const counts = useMemo(() => {
    let sold = 0;
    for (const lot of lots) if (soldOf(lot)) sold += 1;
    return { sold, free: lots.length - sold };
  }, [overrides]);

  const matches = useMemo(() => {
    const q = query.trim().toLowerCase();
    const tokens = q.match(/[0-9]+[a-z]?/g) ?? [];
    if (!q) return [];
    return lots
      .filter((lot) => {
        const mz = lot.mz.toLowerCase();
        const n = String(lot.n);
        if (tokens.length >= 2) return mz === tokens[0] && n === tokens[1];
        if (tokens.length === 1) return mz === tokens[0] || n === tokens[0] || lot.id.toLowerCase().includes(tokens[0]);
        return `${mz} ${n} ${lot.id}`.toLowerCase().includes(q);
      })
      .slice(0, 8);
  }, [query]);

  function clientToPlan(clientX: number, clientY: number) {
    const svg = svgRef.current;
    if (!svg) return null;
    const point = svg.createSVGPoint();
    point.x = clientX;
    point.y = clientY;
    const matrix = svg.getScreenCTM();
    if (!matrix) return null;
    const local = point.matrixTransform(matrix.inverse());
    return { x: local.x, y: local.y };
  }

  function onPointerDown(event: React.PointerEvent<SVGSVGElement>) {
    event.currentTarget.setPointerCapture(event.pointerId);
    const pointers = drag.current?.pointers ?? new Map();
    pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
    drag.current = {
      x: event.clientX,
      y: event.clientY,
      view,
      moved: false,
      pointers,
    };
  }

  function onPointerMove(event: React.PointerEvent<SVGSVGElement>) {
    const state = drag.current;
    if (!state || !state.pointers.has(event.pointerId)) return;
    state.pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
    if (state.pointers.size >= 2) {
      const [a, b] = [...state.pointers.values()];
      const dist = Math.hypot(a.x - b.x, a.y - b.y);
      if (!state.pinch) state.pinch = dist;
      const factor = state.pinch / dist;
      if (Math.abs(factor - 1) > 0.01) {
        const mid = clientToPlan((a.x + b.x) / 2, (a.y + b.y) / 2);
        if (mid) zoomAround(mid.x, mid.y, factor, state.view);
        state.pinch = dist;
        state.view = view;
      }
      state.moved = true;
      return;
    }
    const dx = event.clientX - state.x;
    const dy = event.clientY - state.y;
    if (Math.hypot(dx, dy) > 5) state.moved = true;
    const rect = event.currentTarget.getBoundingClientRect();
    const scale = rect.width / state.view.w;
    setView({
      ...state.view,
      x: state.view.x - dx / scale,
      y: state.view.y - dy / scale,
    });
  }

  function onPointerUp(event: React.PointerEvent<SVGSVGElement>) {
    const state = drag.current;
    if (!state) return;
    state.pointers.delete(event.pointerId);
    if (state.pointers.size === 0) {
      if (!state.moved) {
        const point = clientToPlan(event.clientX, event.clientY);
        if (point) {
          let best: Lot | null = null;
          let bestArea = Infinity;
          for (const lot of lots) {
            if (hidden(lot)) continue;
            if (!inside(lot.poly, point.x, point.y)) continue;
            const box = focusOf(lot);
            const area = box.w * box.h;
            if (area < bestArea) {
              best = lot;
              bestArea = area;
            }
          }
          setSelectedId(best ? best.id : null);
        }
      }
      drag.current = null;
    }
  }

  function zoomAround(px: number, py: number, factor: number, base = view) {
    const nextW = Math.min(plan.view.w * 1.4, Math.max(70, base.w * factor));
    const nextH = nextW * (base.h / base.w);
    const rx = (px - base.x) / base.w;
    const ry = (py - base.y) / base.h;
    setView({ x: px - rx * nextW, y: py - ry * nextH, w: nextW, h: nextH });
  }

  function onWheel(event: React.WheelEvent<SVGSVGElement>) {
    event.preventDefault();
    const point = clientToPlan(event.clientX, event.clientY);
    if (!point) return;
    zoomAround(point.x, point.y, event.deltaY > 0 ? 1.12 : 0.88);
  }

  function hidden(lot: Lot) {
    const sold = soldOf(lot);
    if (filter === "libres" && sold) return true;
    if (filter === "vendidos" && !sold) return true;
    return false;
  }

  async function mark(lot: Lot, vendido: boolean) {
    if (!ready) {
      setError("Ingresa el token para cambiar la disponibilidad.");
      return;
    }
    setError("");
    pending.current.add(lot.id);
    setOverrides((prev) => ({ ...prev, [lot.id]: vendido }));
    try {
      await setLotStatus({ data: { id: lot.id, vendido, token } });
      setSaved(true);
    } catch {
      setOverrides((prev) => {
        const next = { ...prev };
        delete next[lot.id];
        return next;
      });
      setError("No se guardó. Revisa el token.");
    } finally {
      pending.current.delete(lot.id);
    }
  }

  function choose(lot: Lot) {
    setSelectedId(lot.id);
    setView(focusOf(lot));
    setQuery("");
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col bg-ink md:flex-row">
      <div className="relative min-h-0 flex-1">
        <div className="pointer-events-none absolute inset-x-0 top-0 z-10 flex flex-col gap-2 p-3 sm:flex-row sm:flex-wrap sm:items-start sm:justify-between">
          <div className="pointer-events-auto flex flex-wrap gap-2">
            {(
              [
                ["todos", `Todos ${lots.length}`],
                ["libres", `Libres ${counts.free}`],
                ["vendidos", `Vendidos ${counts.sold}`],
              ] as const
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                onClick={() => setFilter(id)}
                className={
                  filter === id
                    ? "rounded-full bg-sheet px-3 py-2 text-sm text-ink"
                    : "rounded-full bg-ink/80 px-3 py-2 text-sm text-sheet"
                }
              >
                {label}
              </button>
            ))}
          </div>
          <form
            className="pointer-events-auto w-full sm:ml-auto sm:w-64"
            onSubmit={(event) => {
              event.preventDefault();
              if (matches[0]) choose(matches[0]);
            }}
          >
            <label className="sr-only" htmlFor="buscar-lote">
              Buscar lote
            </label>
            <input
              id="buscar-lote"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Mz 12 lote 4"
              className="w-full min-w-0 rounded-full border border-line bg-sheet px-4 py-2 text-sm text-ink outline-none"
            />
            {matches.length > 0 && (
              <ul className="mt-2 overflow-hidden rounded-2xl border border-line bg-sheet text-ink">
                {matches.map((lot) => (
                  <li key={lot.id}>
                    <button
                      type="button"
                      className="block w-full px-3 py-2 text-left text-sm"
                      onClick={() => choose(lot)}
                    >
                      {lotLabel(lot)}
                      {lot.precio ? ` · ${pesos(lot.precio)}` : ""}
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </form>
        </div>
        <svg
          ref={svgRef}
          viewBox={`${view.x} ${view.y} ${view.w} ${view.h}`}
          className="h-full w-full touch-none bg-sheet"
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onPointerCancel={onPointerUp}
          onWheel={onWheel}
          role="img"
          aria-label="Plano de lotes de Everia"
        >
          <image href="/everia/plano.jpg" x="0" y="0" width={plan.view.w} height={plan.view.h} />
          {lots.map((lot) => {
            const sold = soldOf(lot);
            const on = lot.id === selectedId;
            const dim = hidden(lot);
            return (
              <polygon
                key={lot.id}
                points={points(lot.poly)}
                className={`everia-lot${sold ? " is-sold" : ""}${on ? " is-on" : ""}${dim ? " is-dim" : ""}`}
              />
            );
          })}
        </svg>
        <div className="absolute bottom-3 left-3 flex gap-2">
          <button
            type="button"
            className="rounded-full bg-sheet px-3 py-2 text-sm text-ink"
            onClick={() => zoomAround(view.x + view.w / 2, view.y + view.h / 2, 0.8)}
          >
            Acercar
          </button>
          <button
            type="button"
            className="rounded-full bg-sheet px-3 py-2 text-sm text-ink"
            onClick={() => setView(HOME)}
          >
            Ver todo
          </button>
        </div>
      </div>
      <aside className="max-h-[46%] overflow-y-auto border-t border-line bg-paper text-ink md:max-h-none md:w-96 md:border-t-0 md:border-l">
        {selected ? (
          <div className="p-4 md:p-5">
            <p className="text-xs tracking-widest text-gold uppercase">{lotLabel(selected)}</p>
            <p className="font-display mt-2 text-4xl leading-none">
              {selected.area ? `${selected.area.toLocaleString("es-CO")} m²` : "Área en plano"}
            </p>
            <p className="font-display mt-2 text-3xl text-pine">
              {selected.precio ? pesos(selected.precio) : "Precio por confirmar"}
            </p>
            {selected.sides && <p className="mt-3 text-sm text-soft">Medidas: {selected.sides}</p>}
            <div className="mt-4">
              <LotBreakdown lot={selected} />
            </div>
            {selected.ubicacion && <p className="mt-3 text-sm text-soft">{selected.ubicacion}</p>}
            <p className="mt-4 text-xs tracking-widest text-mute uppercase">Estado comercial</p>
            <div className="mt-2 grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => mark(selected, false)}
                className={
                  soldOf(selected)
                    ? "rounded-full border border-line px-3 py-3 text-sm"
                    : "rounded-full bg-pine px-3 py-3 text-sm text-sheet"
                }
              >
                Disponible
              </button>
              <button
                type="button"
                onClick={() => mark(selected, true)}
                className={
                  soldOf(selected)
                    ? "rounded-full bg-sold px-3 py-3 text-sm text-sheet"
                    : "rounded-full border border-line px-3 py-3 text-sm"
                }
              >
                Vendido
              </button>
            </div>
            <p className="mt-3 text-sm text-mute">
              {saved
                ? "Queda guardado para el equipo. En otro navegador se ve igual."
                : "Cargando la memoria compartida."}
            </p>
            {error && <p className="mt-2 text-sm text-sold">{error}</p>}
            <SaleTokenForm msg={msg} ready={ready} onSubmit={submit} />
            <div className="mt-6">
              <EveriaCalc lotId={selected.id} />
            </div>
          </div>
        ) : (
          <div className="p-4 md:p-5">
            <img src="/everia/marca.jpg" alt="Everia" className="h-12 w-auto max-w-full object-contain bg-white" />
            <p className="mt-4 text-xs tracking-widest text-gold uppercase">Visor de lotes</p>
            <h1 className="font-display mt-2 text-4xl leading-none">Toca un lote</h1>
            <p className="mt-3 text-sm text-soft">
              Rojo es vendido. El cambio de estado pide token y queda en la memoria del sitio, así
              otro navegador abre el último control.
            </p>
            <p className="mt-4 text-sm text-soft">
              {counts.free} disponibles · {counts.sold} vendidos. Arrastra para mover. En el
              teléfono, pellizca para acercar.
            </p>
            <SaleTokenForm msg={msg} ready={ready} onSubmit={submit} />
            {error && <p className="mt-3 text-sm text-sold">{error}</p>}
            <div className="mt-6">
              <EveriaCalc />
            </div>
          </div>
        )}
      </aside>
    </div>
  );
}
