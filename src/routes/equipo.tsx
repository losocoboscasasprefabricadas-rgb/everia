import { createFileRoute } from "@tanstack/react-router";
import { PageIntro, Shell } from "@/components/shell";
import { people } from "@/lib/playbook";

export const Route = createFileRoute("/equipo")({ component: Equipo });

function Equipo() {
  return (
    <Shell>
      <PageIntro
        kicker="Cuatro personas, un chat"
        title="El trabajo se parte. La venta no se esconde."
        lede="El mismo WhatsApp lo manejan los cuatro. Cada uno entra en su etapa. La agenda dice quién tocó al cliente, para que nadie repita el discurso ni deje un hueco."
      />
      <section className="mx-auto grid max-w-6xl gap-4 px-4 pb-8 md:grid-cols-2 md:px-6">
        {people.map((p) => (
          <article key={p.name} className="border border-line bg-sheet p-5">
            <p className="text-xs tracking-widest text-gold uppercase">{p.team}</p>
            <h2 className="font-display mt-2 text-3xl">{p.name}</h2>
            <p className="text-soft">{p.role}</p>
            <ul className="mt-4 space-y-2 text-sm text-soft">
              {p.does.map((d) => (
                <li key={d} className="border-l border-line pl-3">
                  {d}
                </li>
              ))}
            </ul>
          </article>
        ))}
      </section>

      <section className="mx-auto grid max-w-6xl gap-4 px-4 pb-16 md:grid-cols-2 md:px-6">
        <article className="bg-ink p-6 text-sheet">
          <p className="text-xs tracking-widest text-gold uppercase">Regla 50/50</p>
          <h2 className="font-display mt-3 text-3xl">Cada venta cerrada se parte en dos.</h2>
          <p className="mt-4 text-sm text-sheet/85">
            Equipo 1 — Javier y Adriana — se lleva el 50%: tráfico, pauta, primer mensaje y
            clasificación. Equipo 2 — Herney y Yesenia — se lleva el otro 50%: conciencia,
            llamada, cita, control y seguimiento.
          </p>
          <p className="mt-3 text-sm text-sheet/85">
            Dentro de cada equipo el reparto es parejo, salvo un acuerdo escrito distinto. No hay
            venta “solo de pauta” ni “solo de cierre”: las dos mitades hicieron falta.
          </p>
        </article>
        <article className="border border-line bg-foam p-6">
          <p className="text-xs tracking-widest text-gold uppercase">Dirección Everia</p>
          <h2 className="font-display mt-3 text-3xl">Jhonatan y Laura no entran al tablero.</h2>
          <p className="mt-4 text-sm text-soft">
            Son los directores del proyecto. Reciben en la oficina de Tauramena y manejan sus
            Google Sheets. No les asignamos funciones de este embudo: ni primer mensaje, ni
            llamada, ni etiqueta.
          </p>
          <p className="mt-3 text-sm text-soft">
            El vínculo remoto es la agenda. Ellos consultan ahí el estado del cliente que vamos a
            llevar. Nosotros no les pedimos que cambien su forma de trabajar el proyecto.
          </p>
        </article>
      </section>
    </Shell>
  );
}
