import { useEffect, useMemo, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { EveriaBar } from "@/components/everia-bar";
import { useAdmin } from "@/components/everia-admin";
import { WhatsAppFab } from "@/components/whatsapp-fab";
import { deletePost, likePost, listPosts, savePost, sharePost, viewPost, type BlogPost, type PostCategory } from "@/lib/everia-blog";

export const Route = createFileRoute("/blog")({
  head: () => ({
    meta: [
      { title: "Bitácora Everia · Tauramena" },
      {
        name: "description",
        content: "Avances del loteo Everia, novedades de Tauramena y la casa modelo.",
      },
    ],
  }),
  component: BlogPage,
});

const TABS: { id: PostCategory; label: string }[] = [
  { id: "avances", label: "Avances" },
  { id: "novedades", label: "Novedades" },
  { id: "casa", label: "Casa modelo" },
];

const TAGS: Record<PostCategory, string[]> = {
  avances: ["Amenidades", "Vías", "Mejoras", "Entregas", "Testimonios", "Servicios"],
  novedades: ["Arca de Noé", "Pirámides", "Casa al revés", "Oasis", "Miradores", "Agenda"],
  casa: ["Casa modelo", "Plantas", "Acabados"],
};

function richText(body: string) {
  const parts = body.split(/(https?:\/\/[^\s]+)/g);
  return parts.map((part, index) =>
    part.startsWith("http") ? (
      <a key={index} href={part.replace(/[.,)]$/, "")} target="_blank" rel="noreferrer" className="underline decoration-gold underline-offset-4">
        {part.replace(/[.,)]$/, "")}
      </a>
    ) : (
      <span key={index}>{part}</span>
    ),
  );
}

function minutes(body: string) {
  return Math.max(1, Math.round(body.trim().split(/\s+/).length / 180));
}

function when(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value.slice(0, 10);
  return date.toLocaleDateString("es-CO", { day: "numeric", month: "short", year: "numeric" });
}

function BlogPage() {
  const { sessionId } = useAdmin();
  const [tab, setTab] = useState<PostCategory>("avances");
  const [posts, setPosts] = useState<BlogPost[]>([]);
  const [error, setError] = useState("");
  const [open, setOpen] = useState<BlogPost | null>(null);
  const [composer, setComposer] = useState<BlogPost | null>(null);
  const seen = useState(() => new Set<string>())[0];

  async function reload() {
    const rows = await listPosts();
    setPosts(
      rows.map((row) => ({
        ...row,
        views: Number(row.views) || 0,
        likes: Number(row.likes) || 0,
        shares: Number(row.shares) || 0,
      })),
    );
  }

  useEffect(() => {
    void reload().catch((error) => setError(error instanceof Error ? error.message : "No pude abrir la bitácora."));
  }, []);

  useEffect(() => {
    const id = new URLSearchParams(window.location.search).get("post");
    if (!id || !posts.length) return;
    const found = posts.find((post) => post.id === id);
    if (found) setOpen(found);
  }, [posts]);

  const visible = useMemo(() => posts.filter((post) => post.category === tab), [posts, tab]);

  async function openPost(post: BlogPost) {
    setOpen(post);
    if (seen.has(post.id)) return;
    seen.add(post.id);
    const next = await viewPost({ data: { id: post.id } }).catch(() => null);
    if (!next) return;
    setPosts((list) => list.map((item) => (item.id === post.id ? { ...item, views: item.views + 1 } : item)));
  }

  async function like(post: BlogPost) {
    const key = "everia-likes";
    const liked = new Set(JSON.parse(localStorage.getItem(key) || "[]") as string[]);
    if (liked.has(post.id)) return;
    liked.add(post.id);
    localStorage.setItem(key, JSON.stringify([...liked]));
    const res = await likePost({ data: { id: post.id } });
    setPosts((list) => list.map((item) => (item.id === post.id ? { ...item, likes: res.likes } : item)));
    setOpen((current) => (current?.id === post.id ? { ...current, likes: res.likes } : current));
  }

  async function share(post: BlogPost) {
    const url = `${window.location.origin}/blog?post=${post.id}`;
    const res = await sharePost({ data: { id: post.id } }).catch(() => ({ shares: post.shares }));
    setPosts((list) => list.map((item) => (item.id === post.id ? { ...item, shares: res.shares } : item)));
    if (navigator.share) {
      await navigator.share({ title: post.title, text: post.title, url }).catch(() => undefined);
    } else {
      await navigator.clipboard.writeText(url).catch(() => undefined);
    }
  }

  return (
    <main className="min-h-dvh bg-paper text-ink">
      <EveriaBar here="blog" />
      <div className="mx-auto max-w-5xl px-4 py-6 md:px-8">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="text-xs tracking-[0.22em] text-gold uppercase">Everia · El Jagüito</p>
            <h1 className="font-display mt-2 text-5xl leading-none">Bitácora</h1>
          </div>
          {sessionId ? (
            <button
              type="button"
              className="rounded-full bg-ink px-4 py-2 text-sm text-sheet"
              onClick={() =>
                setComposer({
                  id: "",
                  category: tab,
                  tag: TAGS[tab][0],
                  title: "",
                  body: "",
                  media_url: "",
                  media_kind: "",
                  created_at: new Date().toISOString(),
                  views: 0,
                  likes: 0,
                  shares: 0,
                })
              }
            >
              Nuevo post
            </button>
          ) : null}
        </div>
        <div className="mt-5 flex gap-2 overflow-x-auto">
          {TABS.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={item.id === tab ? "rounded-full bg-ink px-4 py-2 text-sm text-sheet" : "rounded-full border border-line px-4 py-2 text-sm"}
            >
              {item.label}
            </button>
          ))}
        </div>
        {error ? <p className="mt-4 text-sm text-sold">{error}</p> : null}
        {tab === "casa" && visible.length === 0 ? (
          <p className="mt-8 max-w-xl text-soft">La casa modelo se publicará aquí cuando esté lista para visita. Por ahora el lote se mira en el plano.</p>
        ) : null}
        <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {visible.map((post) => (
            <article key={post.id} className="flex flex-col overflow-hidden rounded-3xl border border-line bg-sheet">
              <button type="button" className="text-left" onClick={() => void openPost(post)}>
                {post.media_kind === "video" ? (
                  <video src={post.media_url} className="aspect-[4/3] w-full object-cover" muted playsInline preload="metadata" />
                ) : post.media_url ? (
                  <img src={post.media_url} alt="" className="aspect-[4/3] w-full object-cover" />
                ) : (
                  <div className="aspect-[4/3] bg-pine/15" />
                )}
                <div className="p-4">
                  <p className="text-[10px] tracking-widest text-gold uppercase">{post.tag || "Nota"}</p>
                  <h2 className="font-display mt-1 text-3xl leading-none">{post.title}</h2>
                  <p className="mt-2 text-xs text-mute">
                    {when(post.created_at)} · {minutes(post.body)} min · {post.views} vistas · {post.likes} me gusta
                  </p>
                </div>
              </button>
              <div className="mt-auto flex items-center gap-2 px-4 pb-4">
                <button type="button" className="rounded-full border border-line px-3 py-1.5 text-sm" onClick={() => void like(post)}>
                  Me gusta
                </button>
                <button type="button" className="rounded-full border border-line px-3 py-1.5 text-sm" onClick={() => void share(post)}>
                  Compartir
                </button>
                {sessionId ? (
                  <>
                    <button type="button" aria-label="Editar" className="ml-auto px-2 text-sm" onClick={() => setComposer(post)}>
                      Editar
                    </button>
                    <button
                      type="button"
                      aria-label="Eliminar"
                      className="px-2 text-sm text-sold"
                      onClick={() => {
                        if (!confirm("¿Eliminar este post?")) return;
                        void deletePost({ data: { sessionId, id: post.id } }).then(reload);
                      }}
                    >
                      Borrar
                    </button>
                  </>
                ) : null}
              </div>
            </article>
          ))}
        </div>
      </div>
      {open ? (
        <div className="fixed inset-0 z-[60] flex items-end justify-center bg-ink/60 p-3 sm:items-center" role="dialog" aria-modal="true">
          <article className="max-h-[90dvh] w-full max-w-2xl overflow-y-auto rounded-3xl bg-paper p-5">
            <div className="flex items-start justify-between gap-3">
              <p className="text-xs tracking-widest text-gold uppercase">{open.tag}</p>
              <button type="button" onClick={() => setOpen(null)} className="text-sm">
                Cerrar
              </button>
            </div>
            <h2 className="font-display mt-2 text-4xl leading-none">{open.title}</h2>
            <p className="mt-2 text-xs text-mute">
              {when(open.created_at)} · {minutes(open.body)} min de lectura · {open.views} vistas
            </p>
            {open.media_kind === "video" ? (
              <video src={open.media_url} className="mt-4 w-full rounded-2xl" controls playsInline />
            ) : open.media_url ? (
              <img src={open.media_url} alt="" className="mt-4 w-full rounded-2xl object-cover" />
            ) : null}
            <p className="mt-4 whitespace-pre-wrap text-soft">{richText(open.body)}</p>
            <div className="mt-5 flex gap-2">
              <button type="button" className="rounded-full bg-ink px-4 py-2 text-sm text-sheet" onClick={() => void like(open)}>
                Me gusta · {open.likes}
              </button>
              <button type="button" className="rounded-full border border-line px-4 py-2 text-sm" onClick={() => void share(open)}>
                Compartir · {open.shares}
              </button>
            </div>
          </article>
        </div>
      ) : null}
      {composer && sessionId ? (
        <Composer
          draft={composer}
          sessionId={sessionId}
          onClose={() => setComposer(null)}
          onSaved={() => {
            setComposer(null);
            void reload();
          }}
        />
      ) : null}
      <WhatsAppFab />
    </main>
  );
}

function Composer({
  draft,
  sessionId,
  onClose,
  onSaved,
}: {
  draft: BlogPost;
  sessionId: string;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [title, setTitle] = useState(draft.title);
  const [body, setBody] = useState(draft.body);
  const [tag, setTag] = useState(draft.tag);
  const [category, setCategory] = useState<PostCategory>(draft.category);
  const [mediaUrl, setMediaUrl] = useState(draft.media_url);
  const [mediaKind, setMediaKind] = useState<BlogPost["media_kind"]>(draft.media_kind);
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);

  function onFile(file: File | undefined) {
    if (!file) return;
    if (file.size > 20 * 1024 * 1024) {
      setMsg("El archivo pasa de 20 MB.");
      return;
    }
    const kind = file.type.startsWith("video") ? "video" : file.type.startsWith("image") ? "image" : "";
    if (!kind) {
      setMsg("Solo imagen o video.");
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      setMediaUrl(String(reader.result || ""));
      setMediaKind(kind);
      setMsg("");
    };
    reader.readAsDataURL(file);
  }

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setMsg("");
    try {
      await savePost({
        data: {
          sessionId,
          id: draft.id || undefined,
          category,
          tag,
          title,
          body,
          mediaUrl,
          mediaKind,
        },
      });
      onSaved();
    } catch (error) {
      setMsg(error instanceof Error ? error.message : "No se guardó");
      setBusy(false);
    }
  }

  return (
    <div className="fixed inset-0 z-[65] flex items-end justify-center bg-ink/60 p-3 sm:items-center" role="dialog" aria-modal="true">
      <form onSubmit={submit} className="max-h-[92dvh] w-full max-w-lg overflow-y-auto rounded-3xl bg-paper p-5">
        <div className="flex items-center justify-between">
          <p className="text-xs tracking-widest text-gold uppercase">{draft.id ? "Editar" : "Nuevo post"}</p>
          <button type="button" onClick={onClose} className="text-sm">
            Cerrar
          </button>
        </div>
        <label className="mt-3 block text-sm">
          Sección
          <select value={category} onChange={(event) => setCategory(event.target.value as PostCategory)} className="mt-1 w-full border border-line bg-sheet px-3 py-2">
            {TABS.map((item) => (
              <option key={item.id} value={item.id}>
                {item.label}
              </option>
            ))}
          </select>
        </label>
        <p className="mt-3 text-sm">Ideas de categoría</p>
        <div className="mt-2 flex flex-wrap gap-2">
          {TAGS[category].map((idea) => (
            <button key={idea} type="button" onClick={() => setTag(idea)} className={tag === idea ? "rounded-full bg-ink px-3 py-1 text-xs text-sheet" : "rounded-full border border-line px-3 py-1 text-xs"}>
              {idea}
            </button>
          ))}
        </div>
        <label className="mt-3 block text-sm">
          Título
          <input value={title} onChange={(event) => setTitle(event.target.value)} className="mt-1 w-full border border-line bg-sheet px-3 py-2" required />
        </label>
        <label className="mt-3 block text-sm">
          Descripción
          <textarea value={body} onChange={(event) => setBody(event.target.value)} className="mt-1 min-h-32 w-full border border-line bg-sheet px-3 py-2" required />
        </label>
        <label className="mt-3 block text-sm">
          Imagen o video, hasta 20 MB
          <input type="file" accept="image/*,video/*" className="mt-1 block w-full text-sm" onChange={(event) => onFile(event.target.files?.[0])} />
        </label>
        {msg ? <p className="mt-2 text-sm text-sold">{msg}</p> : null}
        <button type="submit" disabled={busy} className="mt-4 rounded-full bg-pine px-4 py-2 text-sm text-sheet">
          {busy ? "Guardando…" : "Publicar"}
        </button>
      </form>
    </div>
  );
}
