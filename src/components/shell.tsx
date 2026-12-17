import { Link } from "@tanstack/react-router";
import { useState } from "react";
import { nav, WA_DISPLAY, WA_LINK } from "@/lib/playbook";

export function Shell({ children }: { children: React.ReactNode }) {
  const [open, setOpen] = useState(false);

  return (
    <div className="min-h-screen bg-paper text-ink">
      <header className="sticky top-0 z-20 border-b border-line bg-paper/95 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-3 md:px-6">
          <Link to="/" className="min-w-0" onClick={() => setOpen(false)}>
            <p className="text-xs tracking-widest text-gold uppercase">Finca Raíz Tauramena</p>
            <p className="font-display text-xl leading-none">SIGMA Tauramena</p>
          </Link>
          <nav className="hidden items-center gap-1 lg:flex">
            {nav.map((item) => (
              <Link
                key={item.to}
                to={item.to}
                activeOptions={{ exact: true }}
                className="rounded-full px-3 py-2 text-sm text-soft"
                activeProps={{ className: "rounded-full bg-ink px-3 py-2 text-sm text-sheet" }}
              >
                {item.label}
              </Link>
            ))}
          </nav>
          <div className="flex items-center gap-2">
            <a
              href={WA_LINK}
              className="hidden rounded-full bg-pine px-4 py-2 text-sm text-sheet sm:inline-flex"
            >
              {WA_DISPLAY}
            </a>
            <button
              type="button"
              className="rounded-full border border-line px-3 py-2 text-sm lg:hidden"
              aria-expanded={open}
              onClick={() => setOpen((v) => !v)}
            >
              {open ? "Cerrar" : "Menú"}
            </button>
          </div>
        </div>
        {open ? (
          <nav className="border-t border-line px-4 py-3 lg:hidden">
            <ul className="grid grid-cols-2 gap-2">
              {nav.map((item) => (
                <li key={item.to}>
                  <Link
                    to={item.to}
                    onClick={() => setOpen(false)}
                    className="block rounded-2xl border border-line bg-sheet px-3 py-3 text-sm"
                    activeProps={{ className: "block rounded-2xl border border-ink bg-ink px-3 py-3 text-sm text-sheet" }}
                    activeOptions={{ exact: true }}
                  >
                    {item.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        ) : null}
      </header>
      <main>{children}</main>
      <footer className="border-t border-line">
        <div className="mx-auto flex max-w-6xl flex-col gap-2 px-4 py-8 text-sm text-mute md:flex-row md:items-center md:justify-between md:px-6">
          <p>Operación remota desde Yopal. Campo en la oficina de Everia, Tauramena.</p>
          <p>WhatsApp compartido {WA_DISPLAY}</p>
        </div>
      </footer>
    </div>
  );
}

export function Kicker({ children }: { children: React.ReactNode }) {
  return <p className="text-xs tracking-widest text-gold uppercase">{children}</p>;
}

export function PageIntro({
  kicker,
  title,
  lede,
}: {
  kicker: string;
  title: string;
  lede: string;
}) {
  return (
    <header className="mx-auto max-w-6xl px-4 pt-10 pb-6 md:px-6 md:pt-14">
      <Kicker>{kicker}</Kicker>
      <h1 className="font-display mt-3 max-w-3xl text-4xl leading-tight md:text-6xl">{title}</h1>
      <p className="mt-4 max-w-2xl text-lg text-soft">{lede}</p>
    </header>
  );
}

export function CopyBlock({ label, text }: { label: string; text: string }) {
  const [ok, setOk] = useState(false);
  return (
    <article className="border border-line bg-sheet">
      <div className="flex items-center justify-between gap-3 border-b border-line px-4 py-3">
        <p className="text-xs tracking-widest text-gold uppercase">{label}</p>
        <button
          type="button"
          className="rounded-full border border-line px-3 py-2 text-sm"
          onClick={() => {
            void navigator.clipboard.writeText(text);
            setOk(true);
            window.setTimeout(() => setOk(false), 1400);
          }}
        >
          {ok ? "Copiado" : "Copiar"}
        </button>
      </div>
      <pre className="px-4 py-4 font-sans text-sm leading-relaxed whitespace-pre-wrap text-soft">{text}</pre>
    </article>
  );
}
