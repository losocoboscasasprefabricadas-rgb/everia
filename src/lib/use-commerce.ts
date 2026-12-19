import { useEffect, useState } from "react";
import { baseEstado, withPrecio, type Lot } from "@/lib/everia";
import { watchLotStatuses, type LotStatusRow } from "@/lib/everia-status";

export function useCommerce() {
  const [rows, setRows] = useState<Record<string, LotStatusRow>>({});
  const [error, setError] = useState("");

  useEffect(() => {
    return watchLotStatuses(
      (list) => {
        const next: Record<string, LotStatusRow> = {};
        for (const row of list) next[row.lot_id] = row;
        setRows(next);
        setError("");
      },
      () => setError("No pude leer la disponibilidad compartida."),
    );
  }, []);

  function present(lot: Lot): Lot {
    const row = rows[lot.id];
    const estado = row?.estado ?? baseEstado(lot);
    const precio = typeof row?.precio === "number" ? row.precio : lot.precio;
    const next = precio != null && precio !== lot.precio ? withPrecio(lot, precio) : { ...lot };
    next.estado = estado;
    next.vendido = estado === "vendido";
    return next;
  }

  return { present, error, rows };
}
