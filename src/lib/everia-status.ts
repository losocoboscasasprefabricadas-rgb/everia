import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import type { Estado } from "@/lib/everia";

const USER = "Horizonte";
const PASS = "3v3r14";

export type LotStatusRow = {
  lot_id: string;
  vendido: boolean;
  estado: Estado;
  precio: number | null;
};

const estadoSchema = z.enum(["disponible", "separado", "vendido"]);

function asEstado(value: string | null, vendido: boolean): Estado {
  if (value === "vendido" || value === "separado" || value === "disponible") return value;
  return vendido ? "vendido" : "disponible";
}

export function watchLotStatuses(apply: (rows: LotStatusRow[]) => void, onError?: () => void) {
  let live = true;
  const load = () => {
    void getLotStatuses()
      .then((rows) => {
        if (live) apply(rows);
      })
      .catch(() => {
        if (live) onError?.();
      });
  };
  load();
  const onShow = () => {
    if (document.visibilityState === "visible") load();
  };
  document.addEventListener("visibilitychange", onShow);
  window.addEventListener("focus", load);
  window.addEventListener("everia-lots", load);
  const timer = window.setInterval(load, 8000);
  return () => {
    live = false;
    document.removeEventListener("visibilitychange", onShow);
    window.removeEventListener("focus", load);
    window.removeEventListener("everia-lots", load);
    window.clearInterval(timer);
  };
}

export const getLotStatuses = createServerFn({ method: "GET" }).handler(async () => {
  const { getSql } = await import("@/lib/db");
  const sql = await getSql();
  const rows = await sql<{ lot_id: string; vendido: boolean; estado: string | null; precio: number | null }>`
    select lot_id, vendido, estado, precio from everia_lot_status
  `;
  return rows.map((row) => ({
    lot_id: row.lot_id,
    vendido: row.estado ? row.estado === "vendido" : row.vendido,
    estado: asEstado(row.estado, row.vendido),
    precio: row.precio == null || Number.isNaN(Number(row.precio)) ? null : Number(row.precio),
  }));
});

async function requireSession(sessionId: string) {
  const { getSql } = await import("@/lib/db");
  const sql = await getSql();
  const rows = await sql<{ id: string }>`
    select id from everia_admin_session
    where id = ${sessionId} and revoked = false
  `;
  if (!rows.length) throw new Error("Sesión vencida");
  await sql`update everia_admin_session set last_seen = now() where id = ${sessionId}`;
  return sql;
}

export const adminLogin = createServerFn({ method: "POST" })
  .validator(
    z.object({
      user: z.string().max(80),
      pass: z.string().max(80),
      device: z.string().max(180),
    }),
  )
  .handler(async ({ data }) => {
    if (data.user !== USER || data.pass !== PASS) {
      throw new Error("Usuario o contraseña incorrectos");
    }
    const { getSql } = await import("@/lib/db");
    const sql = await getSql();
    const id = crypto.randomUUID();
    await sql`
      insert into everia_admin_session (id, device)
      values (${id}, ${data.device.slice(0, 180)})
    `;
    return { sessionId: id };
  });

export const adminLogout = createServerFn({ method: "POST" })
  .validator(z.object({ sessionId: z.string().min(8) }))
  .handler(async ({ data }) => {
    const { getSql } = await import("@/lib/db");
    const sql = await getSql();
    await sql`update everia_admin_session set revoked = true where id = ${data.sessionId}`;
    return { ok: true as const };
  });

export const adminSessions = createServerFn({ method: "POST" })
  .validator(z.object({ sessionId: z.string().min(8) }))
  .handler(async ({ data }) => {
    const sql = await requireSession(data.sessionId);
    const rows = await sql<{ id: string; device: string; created_at: string; last_seen: string; revoked: boolean }>`
      select id, device, created_at::text, last_seen::text, revoked
      from everia_admin_session
      order by created_at desc
      limit 24
    `;
    return rows;
  });

export const saveLotCommerce = createServerFn({ method: "POST" })
  .validator(
    z.object({
      sessionId: z.string().min(8),
      id: z.string().regex(/^[A-Za-z0-9]+(?:-\d+)+$/),
      estado: estadoSchema.optional(),
      precio: z.number().int().min(1_000_000).max(500_000_000).optional(),
    }),
  )
  .handler(async ({ data }) => {
    const sql = await requireSession(data.sessionId);
    if (!data.estado && data.precio == null) throw new Error("Nada para guardar");
    const vendido = data.estado === "vendido";
    if (data.estado && data.precio != null) {
      await sql`
        insert into everia_lot_status (lot_id, vendido, estado, precio)
        values (${data.id}, ${vendido}, ${data.estado}, ${data.precio})
        on conflict (lot_id) do update
        set vendido = excluded.vendido,
            estado = excluded.estado,
            precio = excluded.precio,
            updated_at = now()
      `;
    } else if (data.estado) {
      await sql`
        insert into everia_lot_status (lot_id, vendido, estado)
        values (${data.id}, ${vendido}, ${data.estado})
        on conflict (lot_id) do update
        set vendido = excluded.vendido,
            estado = excluded.estado,
            updated_at = now()
      `;
    } else if (data.precio != null) {
      await sql`
        insert into everia_lot_status (lot_id, vendido, estado, precio)
        values (${data.id}, false, 'disponible', ${data.precio})
        on conflict (lot_id) do update
        set precio = excluded.precio,
            updated_at = now()
      `;
    }
    return { ok: true as const };
  });
