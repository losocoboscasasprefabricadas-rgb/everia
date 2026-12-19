import raw from "./everia-lots.json";

export type Estado = "disponible" | "separado" | "vendido";

export type Lot = {
  id: string;
  mz: string;
  n: number;
  area: number | null;
  sides: string;
  precio: number | null;
  apartado: number | null;
  inicial: number | null;
  saf: number | null;
  cuota: number | null;
  ubicacion: string;
  vendido: boolean;
  estado: Estado;
  esquina: boolean;
  poly: number[][];
};

type PlanFile = {
  view: { w: number; h: number };
  project: string;
  lots: Lot[];
};

export const plan = raw as PlanFile;

export const lots = plan.lots;

export function pesos(value: number) {
  return new Intl.NumberFormat("es-CO", {
    style: "currency",
    currency: "COP",
    maximumFractionDigits: 0,
  }).format(value);
}

export function lotLabel(lot: Lot) {
  return lot.mz ? `Mz ${lot.mz} · Lote ${lot.n}` : `Lote ${lot.n}`;
}

export function baseEstado(lot: Lot): Estado {
  if (lot.estado === "vendido" || lot.estado === "separado" || lot.estado === "disponible") return lot.estado;
  return lot.vendido ? "vendido" : "disponible";
}

export function withPrecio(lot: Lot, precio: number): Lot {
  const inicial = Math.round(precio * 0.2);
  const saf = precio - inicial;
  return {
    ...lot,
    precio,
    apartado: 1_000_000,
    inicial,
    saf,
    cuota: Math.round(saf / 36),
  };
}

export function inside(poly: number[][], x: number, y: number) {
  let hit = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const xi = poly[i][0];
    const yi = poly[i][1];
    const xj = poly[j][0];
    const yj = poly[j][1];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) {
      hit = !hit;
    }
  }
  return hit;
}

export function lotAt(x: number, y: number) {
  let best: Lot | null = null;
  let bestArea = Infinity;
  for (const lot of lots) {
    if (!inside(lot.poly, x, y)) continue;
    let minX = Infinity;
    let minY = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;
    for (const [px, py] of lot.poly) {
      minX = Math.min(minX, px);
      minY = Math.min(minY, py);
      maxX = Math.max(maxX, px);
      maxY = Math.max(maxY, py);
    }
    const area = (maxX - minX) * (maxY - minY);
    if (area < bestArea) {
      best = lot;
      bestArea = area;
    }
  }
  return best;
}

/** Precio de entrada publicado en la landing. Es el piso de la disponibilidad vigente. */
export const priceFrom = 20_000_000;
