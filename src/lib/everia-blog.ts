import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

export type PostCategory = "avances" | "novedades" | "casa";

export type BlogPost = {
  id: string;
  category: PostCategory;
  tag: string;
  title: string;
  body: string;
  media_url: string;
  media_kind: "" | "image" | "video";
  created_at: string;
  views: number;
  likes: number;
  shares: number;
};

const category = z.enum(["avances", "novedades", "casa"]);

async function requireSession(sessionId: string) {
  const { getSql } = await import("@/lib/db");
  const sql = await getSql();
  const rows = await sql<{ id: string }>`
    select id from everia_admin_session where id = ${sessionId} and revoked = false
  `;
  if (!rows.length) throw new Error("Sesión vencida");
  return sql;
}

export const listPosts = createServerFn({ method: "GET" }).handler(async () => {
  const { getSql } = await import("@/lib/db");
  const sql = await getSql();
  return sql<BlogPost>`
    select id, category, tag, title, body, media_url, media_kind,
           created_at::text, views, likes, shares
    from everia_posts
    order by created_at desc
  `;
});

export const viewPost = createServerFn({ method: "POST" })
  .validator(z.object({ id: z.string().min(2).max(80) }))
  .handler(async ({ data }) => {
    const { getSql } = await import("@/lib/db");
    const sql = await getSql();
    await sql`update everia_posts set views = views + 1 where id = ${data.id}`;
    return { ok: true as const };
  });

export const likePost = createServerFn({ method: "POST" })
  .validator(z.object({ id: z.string().min(2).max(80) }))
  .handler(async ({ data }) => {
    const { getSql } = await import("@/lib/db");
    const sql = await getSql();
    const rows = await sql<{ likes: number }>`
      update everia_posts set likes = likes + 1 where id = ${data.id} returning likes
    `;
    return { likes: rows[0]?.likes ?? 0 };
  });

export const sharePost = createServerFn({ method: "POST" })
  .validator(z.object({ id: z.string().min(2).max(80) }))
  .handler(async ({ data }) => {
    const { getSql } = await import("@/lib/db");
    const sql = await getSql();
    const rows = await sql<{ shares: number }>`
      update everia_posts set shares = shares + 1 where id = ${data.id} returning shares
    `;
    return { shares: rows[0]?.shares ?? 0 };
  });

const media = z.string().max(28_000_000);

export const savePost = createServerFn({ method: "POST" })
  .validator(
    z.object({
      sessionId: z.string().min(8),
      id: z.string().min(2).max(80).optional(),
      category,
      tag: z.string().max(40),
      title: z.string().min(3).max(140),
      body: z.string().min(8).max(8000),
      mediaUrl: media,
      mediaKind: z.enum(["", "image", "video"]),
    }),
  )
  .handler(async ({ data }) => {
    if (data.mediaUrl && !data.mediaUrl.startsWith("data:") && !data.mediaUrl.startsWith("/")) {
      throw new Error("El archivo no es válido");
    }
    const sql = await requireSession(data.sessionId);
    const id = data.id || `post-${crypto.randomUUID().slice(0, 8)}`;
    await sql`
      insert into everia_posts (id, category, tag, title, body, media_url, media_kind)
      values (${id}, ${data.category}, ${data.tag}, ${data.title}, ${data.body}, ${data.mediaUrl}, ${data.mediaKind})
      on conflict (id) do update set
        category = excluded.category,
        tag = excluded.tag,
        title = excluded.title,
        body = excluded.body,
        media_url = excluded.media_url,
        media_kind = excluded.media_kind
    `;
    return { id };
  });

export const deletePost = createServerFn({ method: "POST" })
  .validator(z.object({ sessionId: z.string().min(8), id: z.string().min(2).max(80) }))
  .handler(async ({ data }) => {
    const sql = await requireSession(data.sessionId);
    await sql`delete from everia_posts where id = ${data.id}`;
    return { ok: true as const };
  });
