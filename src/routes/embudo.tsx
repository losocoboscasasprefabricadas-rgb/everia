import { createFileRoute } from "@tanstack/react-router";
import { PageIntro, Shell } from "@/components/shell";
import { stages } from "@/lib/playbook";

export const Route = createFileRoute("/embudo")({ component: Embudo });

function Embudo() {
  return (
    <Shell>
      <PageIntro
        kicker="Embudo comercial"
        title="Nadie salta de anuncio a visita."
        lede="Cada etapa tiene dueño, etiqueta y una salida clara. Si el cliente pide ver el lote antes de la llamada, se le explica que la llamada es para que la visita le sirva."
      />
      <ol className="mx-auto max-w-6xl space-y-4 px-4 pb-16 md:px-6">
        {stages.map((s) => (
          <li key={s.n} className="grid gap-0 border border-line bg-sheet md:grid-cols-12">
            <div className="bg-ink p-5 text-sheet md:col-span-3">
              <p className="text-xs tracking-widest text-gold">{s.n}</p>
              <h2 className="font-display mt-2 text-3xl">{s.name}</h2>
              <p className="mt-4 text-sm text-sheet/75">{s.owner}</p>
              <p className="mt-2 text-xs tracking-widest text-gold uppercase">{s.tag}</p>
            </div>
            <div className="space-y-4 p-5 md:col-span-9">
              <p className="text-lg">{s.goal}</p>
              <div className="grid gap-4 sm:grid-cols-2">
                <Block title="Entra" text={s.enters} />
                <Block title="Sale" text={s.exits} />
                <Block title="Se hace" text={s.does} />
                <Block title="No se hace" text={s.never} />
              </div>
            </div>
          </li>
        ))}
      </ol>
    </Shell>
  );
}

function Block({ title, text }: { title: string; text: string }) {
  return (
    <div>
      <p className="text-xs tracking-widest text-gold uppercase">{title}</p>
      <p className="mt-1 text-sm text-soft">{text}</p>
    </div>
  );
}
