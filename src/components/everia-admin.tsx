import { useEffect, useState } from "react";
import { adminLogin, adminLogout, adminSessions } from "@/lib/everia-status";

const KEY = "everia-admin-session";

export const TAURAMENA_NOTES = [
  {
    title: "Alumbrados de diciembre en Tauramena",
    detail: "El recorrido del parque y las calles ya está en la bitácora, con el video de @nikolv_76 en TikTok. Sirve para quien agenda visita en esta temporada.",
    href: "https://www.tiktok.com/@nikolv_76",
    when: "7 dic 2026",
  },
  {
    title: "Casanare sale a mercados de turismo",
    detail: "ProColombia entregó la ruta de internacionalización del departamento. El safari, el aviturismo y la cultura llanera son la oferta ancla. Idea para hablar del corredor de El Jagüito.",
    href: "https://www.diariodelsur.com.co/noticias/de-los-llanos-al-mundo-casanare-lleva-su-safari-y-cultura-a-los-mercados-internacionales",
    when: "12 dic 2026",
  },
  {
    title: "Faroles y festivales del mes",
    detail: "Morrolandia, Pore y los alumbrados de Tauramena arman el calendario de quien busca planes en Casanare este diciembre.",
    href: "https://www.diariodelsur.com.co/noticias/morrolandia-faroles-y-festivales-llaneros-asi-vive-casanare-su-diciembre",
    when: "12 dic 2026",
  },
  {
    title: "Cusianagás cierra el 24 y el 31 en Tauramena",
    detail: "Dato práctico para quien vive o construye en el municipio: la atención al público no abre esos dos jueves. Las emergencias de gas siguen por la línea 164.",
    href: "https://www.casanarenoticias.com/index.php/politica/item/24910-cusianagas-no-atendera-al-publico-el-24-y-31-de-diciembre-en-cinco-municipios-de-casanare",
    when: "17 dic 2026",
  },
] as const;

export function useAdmin() {
  const [sessionId, setSessionId] = useState("");

  useEffect(() => {
    const sync = () => setSessionId(localStorage.getItem(KEY) ?? "");
    sync();
    window.addEventListener("everia-admin", sync);
    window.addEventListener("storage", sync);
    return () => {
      window.removeEventListener("everia-admin", sync);
      window.removeEventListener("storage", sync);
    };
  }, []);

  async function login(user: string, pass: string) {
    const device = typeof navigator === "undefined" ? "navegador" : navigator.userAgent.slice(0, 160);
    const res = await adminLogin({ data: { user: user.trim(), pass, device } });
    localStorage.setItem(KEY, res.sessionId);
    setSessionId(res.sessionId);
    window.dispatchEvent(new Event("everia-admin"));
  }

  async function logout() {
    const id = sessionId;
    localStorage.removeItem(KEY);
    setSessionId("");
    window.dispatchEvent(new Event("everia-admin"));
    if (id) await adminLogout({ data: { sessionId: id } }).catch(() => undefined);
  }

  return { sessionId, ready: Boolean(sessionId), login, logout };
}

export function AdminButton() {
  const admin = useAdmin();
  const [open, setOpen] = useState<"login" | "sessions" | "notes" | null>(null);
  const [user, setUser] = useState("");
  const [pass, setPass] = useState("");
  const [msg, setMsg] = useState("");
  const [sessions, setSessions] = useState<{ id: string; device: string; created_at: string; last_seen: string }[]>([]);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setMsg("");
    try {
      await admin.login(user, pass);
      setPass("");
      setOpen(null);
    } catch (error) {
      setMsg(error instanceof Error ? error.message : "No pude entrar");
    }
  }

  async function showSessions() {
    if (!admin.sessionId) return;
    const rows = await adminSessions({ data: { sessionId: admin.sessionId } });
    setSessions(rows.filter((row) => !row.revoked));
    setOpen("sessions");
  }

  return (
    <>
      <div className="flex items-center gap-0.5">
        {admin.ready ? (
          <button
            type="button"
            aria-label="Notificaciones"
            className="relative rounded-full px-2 py-2"
            onClick={() => setOpen("notes")}
          >
            <Bell />
            <span className="absolute top-1 right-1 h-1.5 w-1.5 rounded-full bg-[#c0392b]" />
          </button>
        ) : null}
        <button
          type="button"
          className="rounded-full px-2.5 py-2 md:px-3"
          onClick={() => (admin.ready ? showSessions().catch(() => setOpen("login")) : setOpen("login"))}
        >
          Admin
        </button>
      </div>
      {open ? (
        <div className="fixed inset-0 z-[70] flex items-end justify-center bg-ink/55 p-3 sm:items-center" role="dialog" aria-modal="true">
          <div className="max-h-[86dvh] w-full max-w-md overflow-y-auto rounded-3xl bg-paper p-5 text-ink shadow-2xl">
            <div className="flex items-start justify-between gap-3">
              <p className="text-xs tracking-[0.22em] text-gold uppercase">{open === "notes" ? "Ideas de Tauramena" : "Admin"}</p>
              <button type="button" className="text-sm text-mute" onClick={() => setOpen(null)}>
                Cerrar
              </button>
            </div>
            {open === "login" ? (
              <form className="mt-4" onSubmit={submit}>
                <label className="text-sm" htmlFor="admin-user">
                  Usuario
                </label>
                <input
                  id="admin-user"
                  value={user}
                  autoComplete="username"
                  onChange={(event) => setUser(event.target.value)}
                  className="mt-1 w-full border border-line bg-sheet px-3 py-2 text-sm"
                />
                <label className="mt-3 block text-sm" htmlFor="admin-pass">
                  Contraseña
                </label>
                <input
                  id="admin-pass"
                  type="password"
                  value={pass}
                  autoComplete="current-password"
                  onChange={(event) => setPass(event.target.value)}
                  className="mt-1 w-full border border-line bg-sheet px-3 py-2 text-sm"
                />
                {msg ? <p className="mt-2 text-sm text-sold">{msg}</p> : null}
                <button type="submit" className="mt-4 rounded-full bg-ink px-4 py-2 text-sm text-sheet">
                  Entrar
                </button>
              </form>
            ) : null}
            {open === "sessions" ? (
              <div className="mt-4">
                <p className="text-sm text-soft">La sesión queda abierta en este navegador hasta que cierres sesión. Puedes tener otra abierta en el computador.</p>
                <ul className="mt-3 space-y-2">
                  {sessions.map((row) => (
                    <li key={row.id} className="rounded-2xl border border-line px-3 py-2 text-sm">
                      <p className="line-clamp-2 text-ink">{row.device || "Navegador"}</p>
                      <p className="mt-1 text-xs text-mute">
                        {row.id === admin.sessionId ? "Este dispositivo · " : ""}
                        última vez {row.last_seen?.slice(0, 16).replace("T", " ")}
                      </p>
                    </li>
                  ))}
                </ul>
                <button
                  type="button"
                  className="mt-4 rounded-full border border-line px-4 py-2 text-sm"
                  onClick={() => {
                    void admin.logout();
                    setOpen(null);
                  }}
                >
                  Cerrar sesión
                </button>
              </div>
            ) : null}
            {open === "notes" ? (
              <ul className="mt-4 space-y-3">
                {TAURAMENA_NOTES.map((note) => (
                  <li key={note.href} className="rounded-2xl border border-line p-3">
                    <p className="text-[10px] tracking-widest text-gold uppercase">{note.when}</p>
                    <p className="mt-1 font-display text-2xl leading-none">{note.title}</p>
                    <p className="mt-2 text-sm text-soft">{note.detail}</p>
                    <a href={note.href} target="_blank" rel="noreferrer" className="mt-2 inline-block text-sm text-pine underline">
                      Abrir la fuente
                    </a>
                  </li>
                ))}
              </ul>
            ) : null}
          </div>
        </div>
      ) : null}
    </>
  );
}

function Bell() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden className="fill-none stroke-current">
      <path d="M6 9a6 6 0 1 1 12 0c0 7 3 7 3 7H3s3 0 3-7" strokeWidth="1.6" />
      <path d="M10 19a2 2 0 0 0 4 0" strokeWidth="1.6" />
    </svg>
  );
}
