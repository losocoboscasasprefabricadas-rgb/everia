import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { PageIntro, Shell } from "@/components/shell";
import { agendaColumns, emptyLead, labels, type Lead } from "@/lib/playbook";

export const Route = createFileRoute("/agenda")({ component: AgendaPage });

const KEY = "sigma-tauramena-agenda";

function AgendaPage() {
  const [leads, setLeads] = useState<Lead[]>([]);
  const [ready, setReady] = useState(false);
  const [filter, setFilter] = useState("TODAS");
  const [draft, setDraft] = useState<Lead>(() => emptyLead());

  useEffect(() => {
    try {
      const raw = localStorage.getItem(KEY);
      if (raw) setLeads(JSON.parse(raw) as Lead[]);
    } catch {
      setLeads([]);
    }
    setReady(true);
  }, []);

  useEffect(() => {
    if (ready) localStorage.setItem(KEY, JSON.stringify(leads));
  }, [leads, ready]);

  const shown = leads.filter((l) => filter === "TODAS" || l.etiqueta === filter);

  function add(e: React.FormEvent) {
    e.preventDefault();
    if (!draft.cliente.trim()) return;
    setLeads((prev) => [{ ...draft, id: crypto.randomUUID() }, ...prev]);
    setDraft(emptyLead());
  }

  function patch(id: string, partial: Partial<Lead>) {
    setLeads((prev) => prev.map((l) => (l.id === id ? { ...l, ...partial } : l)));
  }

  return (
    <Shell>
      <PageIntro
        kicker="Punto neutro con Everia"
        title="La agenda que los dos lados pueden leer."
        lede="Misma lógica de la hoja de Los Ocobos: cliente, celular, ciudad, observación y marcas de quién lo tocó. Everia no cambia su Google Sheets. Esta lista es el formato de consulta. Lo que escribas aquí queda en este navegador."
      />

      <section className="mx-auto max-w-6xl px-4 pb-8 md:px-6">
        <dl className="grid gap-px border border-line bg-line sm:grid-cols-2">
          {agendaColumns.map((c) => (
            <div key={c.name} className="bg-sheet px-4 py-3">
              <dt className="text-sm">{c.name}</dt>
              <dd className="text-sm text-mute">{c.note}</dd>
            </div>
          ))}
        </dl>
      </section>

      <section className="mx-auto max-w-6xl px-4 pb-6 md:px-6">
        <form onSubmit={add} className="grid gap-3 border border-line bg-sheet p-4 md:grid-cols-4">
          <Input label="Cliente" value={draft.cliente} onChange={(v) => setDraft({ ...draft, cliente: v })} />
          <Input label="Celular" value={draft.cel} onChange={(v) => setDraft({ ...draft, cel: v })} />
          <Input label="Ciudad" value={draft.ciudad} onChange={(v) => setDraft({ ...draft, ciudad: v })} />
          <Input label="Próxima fecha" value={draft.proxima} onChange={(v) => setDraft({ ...draft, proxima: v })} />
          <label className="text-sm md:col-span-2">
            <span className="text-mute">Observaciones</span>
            <input
              className="mt-1 w-full border border-line bg-paper px-3 py-3"
              value={draft.obs}
              onChange={(e) => setDraft({ ...draft, obs: e.target.value })}
            />
          </label>
          <label className="text-sm">
            <span className="text-mute">Etiqueta</span>
            <select
              className="mt-1 w-full border border-line bg-paper px-3 py-3"
              value={draft.etiqueta}
              onChange={(e) => setDraft({ ...draft, etiqueta: e.target.value })}
            >
              {labels.map((l) => (
                <option key={l.name}>{l.name}</option>
              ))}
            </select>
          </label>
          <div className="flex items-end">
            <button type="submit" className="w-full bg-pine px-4 py-3 text-sm text-sheet">
              Agregar a la agenda
            </button>
          </div>
        </form>
      </section>

      <section className="mx-auto max-w-6xl px-4 pb-16 md:px-6">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
          <label className="text-sm text-mute">
            Ver
            <select
              className="ml-2 border border-line bg-sheet px-3 py-2"
              value={filter}
              onChange={(e) => setFilter(e.target.value)}
            >
              <option>TODAS</option>
              {labels.map((l) => (
                <option key={l.name}>{l.name}</option>
              ))}
            </select>
          </label>
          <p className="text-sm text-mute">
            {shown.length} de {leads.length}
          </p>
        </div>

        {shown.length === 0 ? (
          <p className="border border-dashed border-line px-4 py-10 text-center text-sm text-mute">
            Todavía no hay clientes en esta vista. El primero entra con nombre, ciudad y qué anuncio vio.
          </p>
        ) : (
          <ul className="space-y-3">
            {shown.map((l) => (
              <li key={l.id} className="border border-line bg-sheet p-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <h2 className="font-display text-2xl">{l.cliente}</h2>
                    <p className="text-sm text-mute">
                      {l.cel || "Sin celular"} · {l.ciudad || "Sin ciudad"}
                      {l.proxima ? ` · Próxima ${l.proxima}` : ""}
                    </p>
                  </div>
                  <select
                    className="border border-line bg-paper px-2 py-2 text-sm"
                    value={l.etiqueta}
                    onChange={(e) => patch(l.id, { etiqueta: e.target.value })}
                  >
                    {labels.map((lab) => (
                      <option key={lab.name}>{lab.name}</option>
                    ))}
                  </select>
                </div>
                {l.obs ? <p className="mt-3 text-sm text-soft">{l.obs}</p> : null}
                <div className="mt-4 flex flex-wrap gap-2">
                  <Toggle on={l.jav} label="JAV" onClick={() => patch(l.id, { jav: !l.jav })} />
                  <Toggle on={l.adr} label="ADR" onClick={() => patch(l.id, { adr: !l.adr })} />
                  <Toggle on={l.her} label="HER" onClick={() => patch(l.id, { her: !l.her })} />
                  <Toggle on={l.yes} label="YES" onClick={() => patch(l.id, { yes: !l.yes })} />
                  <Toggle on={l.oficina} label="Oficina" onClick={() => patch(l.id, { oficina: !l.oficina })} />
                  <Toggle on={l.plano} label="Plano" onClick={() => patch(l.id, { plano: !l.plano })} />
                  <Toggle on={l.venta} label="Venta" onClick={() => patch(l.id, { venta: !l.venta })} />
                  <button
                    type="button"
                    className="rounded-full border border-line px-3 py-2 text-sm text-mute"
                    onClick={() => setLeads((prev) => prev.filter((x) => x.id !== l.id))}
                  >
                    Quitar
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
    </Shell>
  );
}

function Input({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
}) {
  return (
    <label className="text-sm">
      <span className="text-mute">{label}</span>
      <input
        className="mt-1 w-full border border-line bg-paper px-3 py-3"
        value={value}
        onChange={(e) => onChange(e.target.value)}
      />
    </label>
  );
}

function Toggle({ on, label, onClick }: { on: boolean; label: string; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={
        on
          ? "rounded-full bg-pine px-3 py-2 text-sm text-sheet"
          : "rounded-full border border-line px-3 py-2 text-sm"
      }
    >
      {label}
    </button>
  );
}
