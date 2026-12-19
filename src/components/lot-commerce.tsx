import { useEffect, useState } from "react";
import { pesos, type Estado, type Lot } from "@/lib/everia";
import { saveLotCommerce } from "@/lib/everia-status";

const ORDER: { id: Estado; label: string }[] = [
  { id: "disponible", label: "Disponible" },
  { id: "separado", label: "Separado" },
  { id: "vendido", label: "Vendido" },
];

export function estadoLabel(estado: Estado) {
  if (estado === "vendido") return "Vendido";
  if (estado === "separado") return "Separado";
  return "Disponible";
}

export function LotCommerce({
  lot,
  sessionId,
  onSaved,
}: {
  lot: Lot;
  sessionId: string;
  onSaved: () => void;
}) {
  const [estado, setEstado] = useState<Estado>(lot.estado);
  const [editing, setEditing] = useState(false);
  const [priceText, setPriceText] = useState("");
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    setEstado(lot.estado);
    setEditing(false);
    setPriceText("");
    setMsg("");
  }, [lot.id, lot.estado, lot.precio]);

  async function save() {
    setBusy(true);
    setMsg("");
    const digits = priceText.replace(/\D/g, "");
    const precio = editing ? Number(digits) : undefined;
    if (editing && (!precio || precio < 1_000_000)) {
      setMsg("Escribe el precio completo, en pesos.");
      setBusy(false);
      return;
    }
    try {
      await saveLotCommerce({
        data: { sessionId, id: lot.id, estado, precio },
      });
      setEditing(false);
      setMsg("Guardado en el plano, el tour y la portada.");
      onSaved();
    } catch (error) {
      setMsg(error instanceof Error ? error.message : "No se guardó");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mt-2">
      <p className="font-display flex items-center gap-2 text-3xl text-pine">
        <span>{lot.precio ? pesos(lot.precio) : "Precio por confirmar"}</span>
        {sessionId ? (
          <button type="button" aria-label="Editar precio" className="text-ink" onClick={() => setEditing((open) => !open)}>
            <Pencil />
          </button>
        ) : null}
      </p>
      {!sessionId ? (
        <p className="mt-3 text-sm text-soft">
          {estadoLabel(lot.estado)}
          {lot.esquina ? " · Esquinero" : ""}
        </p>
      ) : (
        <>
          {editing ? (
            <label className="mt-3 block text-sm">
              Nuevo precio, en pesos
              <input
                inputMode="numeric"
                value={priceText}
                onChange={(event) => setPriceText(event.target.value)}
                className="mt-1 w-full border border-line bg-sheet px-3 py-2"
                placeholder="24000000"
              />
            </label>
          ) : null}
          <p className="mt-4 text-xs tracking-widest text-mute uppercase">Disponibilidad</p>
          <div className="mt-2 grid grid-cols-3 gap-2">
            {ORDER.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setEstado(item.id)}
                className={
                  estado === item.id
                    ? "rounded-full bg-ink px-2 py-2 text-xs text-sheet"
                    : "rounded-full border border-line px-2 py-2 text-xs"
                }
              >
                {item.label}
              </button>
            ))}
          </div>
          <button
            type="button"
            disabled={busy}
            onClick={() => void save()}
            className="mt-2 w-full rounded-full bg-pine px-3 py-3 text-sm text-sheet"
          >
            {busy ? "Guardando…" : "Guardar"}
          </button>
          {msg ? <p className="mt-2 text-sm text-mute">{msg}</p> : null}
        </>
      )}
    </div>
  );
}

function Pencil() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden className="fill-none stroke-current">
      <path d="M12 20h9" strokeWidth="1.6" />
      <path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L8 18l-4 1 1-4Z" strokeWidth="1.6" />
    </svg>
  );
}
