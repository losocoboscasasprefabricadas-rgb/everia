import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { CopyBlock, PageIntro, Shell } from "@/components/shell";
import { pieces } from "@/lib/playbook";

export const Route = createFileRoute("/contenidos")({ component: Contenidos });

const filters = ["Todos", "Tráfico", "Conciencia", "Remarketing"] as const;

function Contenidos() {
  const [filter, setFilter] = useState<(typeof filters)[number]>("Todos");
  const shown = pieces.filter((p) => filter === "Todos" || p.stage === filter);

  return (
    <Shell>
      <PageIntro
        kicker="Parrilla por etapa"
        title="La pieza vende el dato. El chat vende la decisión."
        lede="No hay calendario de publicación por fecha. Hay piezas de tráfico, piezas de conciencia y piezas de remarketing. Javier publica según qué etapa del embudo esté seca."
      />

      <section className="mx-auto grid max-w-6xl gap-4 px-4 pb-8 md:grid-cols-3 md:px-6">
        <article className="border border-line p-5">
          <h2 className="font-display text-2xl">Título</h2>
          <p className="mt-2 text-sm text-soft">Cifra + ciudad. Una promesa. Sin poema y sin lista de atractivos.</p>
        </article>
        <article className="border border-line p-5">
          <h2 className="font-display text-2xl">Pieza</h2>
          <p className="mt-2 text-sm text-soft">Entre 5 y 8 datos visibles: precio, medida, ciudad, separación, plazo, avance.</p>
        </article>
        <article className="border border-line p-5">
          <h2 className="font-display text-2xl">Cuerpo y CTA</h2>
          <p className="mt-2 text-sm text-soft">Lista corta de contexto. Cierra con un verbo: INFO, SEPARO, CUOTA, LLAMADA.</p>
        </article>
      </section>

      <div className="mx-auto flex max-w-6xl gap-2 overflow-x-auto px-4 pb-6 md:px-6">
        {filters.map((f) => (
          <button
            key={f}
            type="button"
            onClick={() => setFilter(f)}
            className={
              filter === f
                ? "rounded-full bg-ink px-4 py-2 text-sm text-sheet"
                : "rounded-full border border-line px-4 py-2 text-sm"
            }
          >
            {f}
          </button>
        ))}
      </div>

      <section className="mx-auto grid max-w-6xl gap-6 px-4 pb-16 md:px-6">
        {shown.map((p) => (
          <article key={p.id} className="grid overflow-hidden border border-line bg-sheet lg:grid-cols-5">
            <div className="bg-pine p-5 text-sheet lg:col-span-2">
              <p className="text-xs tracking-widest text-gold uppercase">{p.stage}</p>
              <h2 className="font-display mt-3 text-3xl leading-tight">{p.title}</h2>
              <ul className="mt-5 grid grid-cols-2 gap-2">
                {p.data.map((d) => (
                  <li key={d} className="border border-sheet/20 px-2 py-3 text-center text-sm">
                    {d}
                  </li>
                ))}
              </ul>
            </div>
            <div className="p-5 lg:col-span-3">
              <CopyBlock
                label="Copy listo"
                text={`${p.title}\n\n${p.body}\n\n${p.cta}`}
              />
            </div>
          </article>
        ))}
      </section>
    </Shell>
  );
}
