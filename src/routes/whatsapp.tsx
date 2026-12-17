import { createFileRoute } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { CopyBlock, PageIntro, Shell } from "@/components/shell";
import { callSteps, capsules, labels } from "@/lib/playbook";

export const Route = createFileRoute("/whatsapp")({ component: Whatsapp });

const firstMessage = `Hola, te escribe Finca Raíz Tauramena.
Vi tu mensaje por los lotes en Tauramena.

Para ubicarte sin rodeos:
• Proyecto Everia, vereda El Jagüito
• Desde $22.000.000
• Separas con $1.000.000
• El saldo va a 36 meses sin intereses
• Las vías van al 70% y ya hay red eléctrica

¿Me confirmas tu nombre y desde qué ciudad escribes?
Con eso te dejo la información en orden y, si te hace sentido, agendamos una llamada corta antes de pensar en la visita.`;

function Whatsapp() {
  const [nombre, setNombre] = useState("");
  const [asesor, setAsesor] = useState("Herney");
  const [temas, setTemas] = useState("medidas, forma de pago y avance de vías");
  const [paso, setPaso] = useState("confirmar visita con la oficina de Everia");

  const cierre = useMemo(() => {
    const quien = nombre.trim() || "—";
    return `Hola ${quien}. Quedó registro de la llamada.\nHablaste con ${asesor}.\nTemas que revisamos:\n• ${temas}\nSiguiente paso: ${paso}.\n¿Confirmamos?`;
  }, [nombre, asesor, temas, paso]);

  return (
    <Shell>
      <PageIntro
        kicker="WhatsApp 310 754 6779"
        title="Un número. Cuatro oficios. Cero chats paralelos."
        lede="Facebook e Instagram del portafolio Finca Raíz Tauramena caen aquí. La conciencia de Tauramena y de Everia se construye en este chat, con cápsulas, y se cierra en una llamada antes de agendar terreno."
      />

      <section className="mx-auto grid max-w-6xl gap-4 px-4 pb-10 md:grid-cols-3 md:px-6">
        {[
          ["1", "Adriana abre", "Primer mensaje, nombre, ciudad, etiqueta NUEVO y ficha. Si no responde en 15 minutos, cubre Herney y lo anota."],
          ["2", "Herney educa", "Una cápsula por duda. Siempre termina pidiendo la llamada. No manda el lote todavía."],
          ["3", "Yesenia cuida", "No abre temas nuevos. Confirma hora, cita, no-show y el mensaje de acuerdo."],
        ].map(([n, t, d]) => (
          <article key={n} className="border border-line bg-sheet p-5">
            <p className="font-display text-3xl text-gold">{n}</p>
            <h2 className="mt-2 text-lg">{t}</h2>
            <p className="mt-2 text-sm text-soft">{d}</p>
          </article>
        ))}
      </section>

      <section className="mx-auto max-w-6xl px-4 pb-12 md:px-6">
        <h2 className="font-display text-3xl">Etiquetas</h2>
        <p className="mt-2 max-w-2xl text-sm text-soft">
          La etiqueta del chat y la de la agenda tienen que ser la misma. Quien cambia el paso,
          cambia las dos.
        </p>
        <ul className="mt-6 grid gap-2 sm:grid-cols-2">
          {labels.map((l) => (
            <li key={l.name} className="grid grid-cols-1 border border-line bg-sheet sm:grid-cols-5">
              <p className="bg-ink px-3 py-3 text-xs tracking-widest text-gold sm:col-span-2">{l.name}</p>
              <p className="px-3 py-3 text-sm text-soft sm:col-span-3">{l.use}</p>
            </li>
          ))}
        </ul>
      </section>

      <section className="border-y border-line bg-sheet">
        <div className="mx-auto grid max-w-6xl gap-6 px-4 py-12 md:px-6 lg:grid-cols-2">
          <CopyBlock label="Mensaje principal · Adriana" text={firstMessage} />
          <div>
            <h2 className="font-display text-3xl">Después de la llamada</h2>
            <p className="mt-2 text-sm text-soft">
              Este texto lo ven los cuatro. Por eso lleva nombre del asesor, temas y siguiente paso.
            </p>
            <form className="mt-4 space-y-3">
              <Field label="Cliente" value={nombre} onChange={setNombre} />
              <label className="block text-sm">
                <span className="text-mute">Asesor</span>
                <select
                  className="mt-1 w-full border border-line bg-paper px-3 py-3"
                  value={asesor}
                  onChange={(e) => setAsesor(e.target.value)}
                >
                  {["Herney", "Yesenia", "Adriana", "Javier"].map((n) => (
                    <option key={n}>{n}</option>
                  ))}
                </select>
              </label>
              <Field label="Temas tratados" value={temas} onChange={setTemas} />
              <Field label="Siguiente paso" value={paso} onChange={setPaso} />
            </form>
            <div className="mt-4">
              <CopyBlock label="Mensaje de acuerdo" text={cierre} />
            </div>
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-4 py-12 md:px-6">
        <h2 className="font-display text-3xl">Cápsulas de conciencia</h2>
        <p className="mt-2 max-w-2xl text-sm text-soft">
          Se mandan de una en una, según la pregunta. No son el anuncio. Aquí sí se explica el
          producto. Cada una busca la llamada.
        </p>
        <div className="mt-6 grid gap-4 md:grid-cols-2">
          {capsules.map((c) => (
            <CopyBlock key={c.title} label={c.title} text={c.text} />
          ))}
        </div>
      </section>

      <section className="bg-ink text-sheet">
        <div className="mx-auto max-w-6xl px-4 py-12 md:px-6">
          <h2 className="font-display text-3xl">Guion de la llamada o videollamada</h2>
          <p className="mt-2 max-w-2xl text-sm text-sheet/75">
            Ocho puntos, en este orden. En videollamada se proyecta la pantalla: KMZ, plano y la
            tabla de precios. Al terminar, el cliente debería poder repetir precio, pago y siguiente
            paso.
          </p>
          <ol className="mt-6 grid gap-3 md:grid-cols-2">
            {callSteps.map((step, i) => (
              <li key={step} className="flex gap-3 border border-sheet/15 p-4">
                <span className="font-display text-gold">{String(i + 1).padStart(2, "0")}</span>
                <span className="text-sm">{step}</span>
              </li>
            ))}
          </ol>
        </div>
      </section>
    </Shell>
  );
}

function Field({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
}) {
  return (
    <label className="block text-sm">
      <span className="text-mute">{label}</span>
      <input
        className="mt-1 w-full border border-line bg-paper px-3 py-3"
        value={value}
        onChange={(e) => onChange(e.target.value)}
      />
    </label>
  );
}
