import { useEffect, useMemo, useState } from "react";
import { lots, pesos, type Lot } from "@/lib/everia";

const APARTADO = 1_000_000;

const manzanas = [...new Set(lots.map((lot) => lot.mz))].sort((a, b) =>
  a.localeCompare(b, "es", { numeric: true }),
);

export function LotBreakdown({ lot }: { lot: Lot }) {
  const precio = lot.precio ?? 0;
  if (!precio) return <p className="text-sm text-soft">Este lote todavía no tiene precio en el plano.</p>;
  const apartado = APARTADO;
  const inicial = Math.round(precio * 0.2);
  const resto = Math.max(0, inicial - apartado);
  const financiar = Math.max(0, precio - inicial);
  const cuota = Math.round(financiar / 36);
  const total = apartado + resto + financiar;
  const parts = [
    { label: "Separación", value: apartado, tone: "bg-gold" },
    { label: "Resto de la inicial", value: resto, tone: "bg-pine" },
    { label: "Por financiar", value: financiar, tone: "bg-ink/25" },
  ];
  const sum = [
    ["Separación, dentro de la inicial", apartado],
    ["Saldo de la inicial", resto],
    ["Las 36 cuotas, juntas", financiar],
  ] as const;
  return (
    <div className="text-sm">
      <p className="text-[10px] tracking-[0.18em] text-mute uppercase">Valor de la inicial · 20%</p>
      <p className="font-display text-[1.7rem] leading-none tabular-nums">{pesos(inicial)}</p>
      <p className="mt-1 text-xs leading-snug text-mute">
        Este es el 20% completo, en pesos. El millón de separación ya va dentro.
      </p>

      <div className="mt-3 flex items-start justify-between gap-3 border-t border-line pt-3">
        <div className="min-w-0">
          <p className="leading-tight">Separación</p>
          <p className="mt-0.5 text-xs leading-snug text-mute">Hace parte de la inicial. No va aparte.</p>
        </div>
        <p className="shrink-0 font-display text-xl tabular-nums">{pesos(apartado)}</p>
      </div>
      <div className="mt-3 flex items-start justify-between gap-3 border-t border-line pt-3">
        <div className="min-w-0">
          <p className="leading-tight">Saldo para completar la inicial</p>
          <p className="mt-0.5 text-xs leading-snug text-mute">
            Lo que falta del 20% después del millón. Se paga en 30 días.
          </p>
        </div>
        <p className="shrink-0 font-display text-xl tabular-nums">{pesos(resto)}</p>
      </div>

      <div className="mt-4">
        <div className="flex items-baseline justify-between gap-3">
          <p className="text-[10px] tracking-[0.18em] text-mute uppercase">Financiación</p>
          <p className="font-display text-xl tabular-nums">{pesos(financiar)}</p>
        </div>
        <div className="mt-2 flex h-3 overflow-hidden rounded-full bg-line" aria-hidden>
          {parts.map((part) => (
            <div key={part.label} className={part.tone} style={{ width: `${(part.value / precio) * 100}%` }} />
          ))}
        </div>
        <div className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-[11px] text-mute">
          {parts.map((part) => (
            <span key={part.label} className="inline-flex items-center gap-1.5">
              <span className={`h-2 w-2 rounded-full ${part.tone}`} />
              {part.label}
            </span>
          ))}
        </div>
        <p className="mt-1 text-xs leading-snug text-mute">El precio menos la inicial completa. Sin interés.</p>
      </div>

      <div className="mt-4 flex items-baseline justify-between gap-3 border-t border-line pt-3">
        <div>
          <p>36 cuotas</p>
          <p className="text-xs text-mute">Cada mes, sin interés.</p>
        </div>
        <p className="shrink-0 font-display text-xl tabular-nums">{pesos(cuota)}</p>
      </div>

      <div className="mt-4 rounded-2xl bg-foam px-3 py-3">
        <p className="text-[10px] tracking-[0.18em] text-pine uppercase">Suman el valor del lote</p>
        <ul className="mt-2 space-y-1.5">
          {sum.map(([label, value]) => (
            <li key={label} className="flex justify-between gap-3">
              <span className="min-w-0">{label}</span>
              <span className="shrink-0 tabular-nums">{pesos(value)}</span>
            </li>
          ))}
          <li className="flex justify-between gap-3 border-t border-pine/20 pt-1.5 font-display text-lg">
            <span>Total</span>
            <span className="tabular-nums">{pesos(total)}</span>
          </li>
        </ul>
        <p className="mt-2 text-xs leading-snug text-pine">
          {total === precio
            ? "No hay cobros adicionales. Esta suma es el precio del lote."
            : `El precio del lote es ${pesos(precio)}.`}
        </p>
      </div>
    </div>
  );
}

export function EveriaCalc({ lotId }: { lotId?: string }) {
  const preset = lots.find((lot) => lot.id === lotId && lot.precio);
  const [mz, setMz] = useState(preset?.mz ?? manzanas[0] ?? "");
  const [id, setId] = useState(preset?.id ?? "");
  const [pct, setPct] = useState(20);
  const [months, setMonths] = useState(36);

  const inMz = useMemo(
    () => lots.filter((lot) => lot.mz === mz && lot.precio).sort((a, b) => a.n - b.n),
    [mz],
  );
  const lot: Lot | undefined = inMz.find((item) => item.id === id) ?? inMz[0];

  useEffect(() => {
    if (!preset) return;
    setMz(preset.mz);
    setId(preset.id);
  }, [preset]);

  useEffect(() => {
    if (!inMz.some((item) => item.id === id) && inMz[0]) setId(inMz[0].id);
  }, [inMz, id]);

  const precio = lot?.precio ?? 0;
  const inicial = Math.round(precio * (pct / 100));
  const resto = Math.max(0, inicial - APARTADO);
  const saldo = Math.max(0, precio - inicial);
  const cuota = months > 0 ? Math.round(saldo / months) : 0;

  return (
    <div className="border border-line bg-sheet p-5 text-ink md:p-7">
      <p className="text-xs tracking-[0.22em] text-gold uppercase">Calculadora</p>
      <h3 className="font-display mt-2 text-3xl leading-none">El precio del lote no se mueve.</h3>
      <p className="mt-3 text-sm text-soft">
        Elige manzana y lote. El valor sale del plano. Puedes subir la inicial o bajar el número de
        cuotas. El millón de separación ya hace parte de esa inicial.
      </p>
      <div className="mt-5 grid gap-3 sm:grid-cols-2">
        <label className="text-sm">
          <span className="text-mute">Manzana</span>
          <select
            value={mz}
            onChange={(event) => setMz(event.target.value)}
            className="mt-1 w-full border border-line bg-paper px-3 py-2"
          >
            {manzanas.map((item) => (
              <option key={item} value={item}>
                Mz {item}
              </option>
            ))}
          </select>
        </label>
        <label className="text-sm">
          <span className="text-mute">Lote</span>
          <select
            value={lot?.id ?? ""}
            onChange={(event) => setId(event.target.value)}
            className="mt-1 w-full border border-line bg-paper px-3 py-2"
          >
            {inMz.map((item) => (
              <option key={item.id} value={item.id}>
                Lote {item.n}
                {item.area ? ` · ${item.area} m²` : ""}
              </option>
            ))}
          </select>
        </label>
      </div>
      {lot ? (
        <>
          <p className="font-display mt-6 text-4xl leading-none text-pine">{pesos(precio)}</p>
          <p className="mt-1 text-sm text-mute">
            {lot.area ? `${lot.area.toLocaleString("es-CO")} m²` : "Área en el plano"}
            {lot.sides ? ` · ${lot.sides}` : ""}
            {lot.ubicacion ? ` · ${lot.ubicacion}` : ""}
          </p>
          <label className="mt-6 block text-sm">
            <span className="flex justify-between gap-3">
              <span>Inicial</span>
              <span className="tabular-nums">
                {pct}% · {pesos(inicial)}
              </span>
            </span>
            <input
              type="range"
              min={20}
              max={80}
              step={1}
              value={pct}
              onChange={(event) => setPct(Number(event.target.value))}
              className="mt-2 w-full accent-pine"
              suppressHydrationWarning
            />
          </label>
          <label className="mt-4 block text-sm">
            <span className="flex justify-between">
              <span>Cuotas sin interés</span>
              <span>{months}</span>
            </span>
            <input
              type="range"
              min={6}
              max={36}
              step={1}
              value={months}
              onChange={(event) => setMonths(Number(event.target.value))}
              className="mt-2 w-full accent-pine"
              suppressHydrationWarning
            />
          </label>
          <dl className="mt-6 divide-y divide-line border-y border-line text-sm">
            {[
              ["Separación, dentro de la inicial", pesos(APARTADO)],
              ["Inicial completa", pesos(inicial)],
              ["Saldo de la inicial, 30 días", pesos(resto)],
              ["Saldo a financiar", pesos(saldo)],
              [`Cuota, ${months} meses`, pesos(cuota)],
            ].map(([k, v]) => (
              <div key={k} className="flex items-baseline justify-between gap-4 py-2.5">
                <dt className="text-mute">{k}</dt>
                <dd className="font-display text-xl">{v}</dd>
              </div>
            ))}
          </dl>
          <p className="mt-3 text-xs text-mute">
            El millón hace parte de la inicial. En 30 días se paga lo que falta de ese porcentaje. Lo
            financiado es el precio menos la inicial, sin interés. Al 20% y a 36 meses el resultado es el
            de la ficha.
          </p>
        </>
      ) : (
        <p className="mt-4 text-sm text-soft">Esta manzana no tiene precio cargado.</p>
      )}
    </div>
  );
}
