import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

const TOKEN = "3v3r14";

export type LotStatusRow = { lot_id: string; vendido: boolean };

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
  const timer = window.setInterval(load, 8000);
  return () => {
    live = false;
    document.removeEventListener("visibilitychange", onShow);
    window.removeEventListener("focus", load);
    window.clearInterval(timer);
  };
}

export const getLotStatuses = createServerFn({ method: "GET" }).handler(async () => {
  const { getSql } = await import("@/lib/db");
  const sql = await getSql();
  return sql<{ lot_id: string; vendido: boolean }>`
    select lot_id, vendido from everia_lot_status
  `;
});

export const setLotStatus = createServerFn({ method: "POST" })
  .validator(
    z.object({
      id: z.string().regex(/^[A-Za-z0-9]+(?:-\d+)+$/),
      vendido: z.boolean(),
      token: z.string(),
    }),
  )
  .handler(async ({ data }) => {
    if (data.token !== TOKEN) {
      throw new Error("Token inválido");
    }
    const { getSql } = await import("@/lib/db");
    const sql = await getSql();
    await sql`
      insert into everia_lot_status (lot_id, vendido)
      values (${data.id}, ${data.vendido})
      on conflict (lot_id) do update
      set vendido = excluded.vendido, updated_at = now()
    `;
    return { ok: true as const };
  });
