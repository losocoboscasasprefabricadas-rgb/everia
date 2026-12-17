import { createFileRoute } from "@tanstack/react-router";
import { CopyBlock, PageIntro, Shell } from "@/components/shell";
import { kmzLayers } from "@/lib/playbook";

export const Route = createFileRoute("/campo")({ component: Campo });

const preVisit = `Hola. Tu visita a Everia quedó así:
• Día y hora: —
• Punto de encuentro: oficina de Everia, Tauramena
• Te recibe el equipo del proyecto en campo
• Lleva documento y, si vienes acompañado, avísanos con quién

El día anterior te confirmamos. Si no puedes, respóndenos y movemos el cupo.`;

function Campo() {
  return (
    <Shell>
      <PageIntro
        kicker="Terreno"
        title="Yopal coordina. Tauramena recibe."
        lede="La visita no sale del anuncio. Sale de una llamada en la que el cliente ya entiende precio, pago y qué va a ver. Everia pone la oficina y el anfitrión. Nosotros ponemos la hora y el control."
      />

      <section className="mx-auto grid max-w-6xl gap-4 px-4 pb-10 md:px-6 lg:grid-cols-3">
        <img src="/media/via.jpg" alt="Vía abierta entre potreros del llano" className="h-56 w-full object-cover lg:col-span-2 lg:h-full" />
        <img src="/media/lote.jpg" alt="Lote verde con palmas y montaña al fondo" className="h-56 w-full object-cover lg:h-full" />
      </section>

      <section className="mx-auto grid max-w-6xl gap-4 px-4 pb-10 md:grid-cols-3 md:px-6">
        {[
          ["Cupo normal", "Yesenia pide la hora a la oficina de Everia. Jhonatan recibe en Tauramena. La agenda marca Oficina y la etiqueta pasa a Cita programada."],
          ["Fin de semana lleno", "Si se juntan varias salidas el sábado o el domingo, Javier decide quién viaja desde Yopal. Ese apoyo no reemplaza a Everia: suma manos en campo."],
          ["Después", "El mismo día, Yesenia escribe si asistió, qué medida miró y cuál es el siguiente paso. Sin esa nota, la visita no cuenta."],
        ].map(([t, d]) => (
          <article key={t} className="border border-line bg-sheet p-5">
            <h2 className="font-display text-2xl">{t}</h2>
            <p className="mt-2 text-sm text-soft">{d}</p>
          </article>
        ))}
      </section>

      <section className="border-y border-line bg-sheet">
        <div className="mx-auto grid max-w-6xl gap-8 px-4 py-12 md:grid-cols-2 md:px-6">
          <div>
            <h2 className="font-display text-3xl">KMZ antes de ir</h2>
            <p className="mt-3 text-sm text-soft">
              En la videollamada Herney abre Google Earth con el KMZ del proyecto. El cliente ve
              acceso, vías y lote antes de montarse al carro. El archivo lo mantiene Javier junto
              con el plano; cuando Everia lo actualice, se reemplaza, no se duplica.
            </p>
            <ol className="mt-5 space-y-3">
              {kmzLayers.map((layer, i) => (
                <li key={layer} className="flex gap-3 text-sm">
                  <span className="text-gold">{String(i + 1).padStart(2, "0")}</span>
                  <span className="text-soft">{layer}</span>
                </li>
              ))}
            </ol>
          </div>
          <CopyBlock label="Confirmación de visita" text={preVisit} />
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-4 py-12 md:px-6">
        <h2 className="font-display text-3xl">Lo que vuelve de campo</h2>
        <div className="mt-6 overflow-x-auto border border-line">
          <table className="w-full min-w-[36rem] text-left text-sm">
            <thead className="bg-ink text-sheet">
              <tr>
                {["Dato", "Quién lo escribe", "Dónde queda"].map((h) => (
                  <th key={h} className="px-3 py-3 font-normal">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="bg-sheet">
              {[
                ["Asistió o no", "Yesenia", "Etiqueta y nota de la agenda"],
                ["Medida que miró", "Quien estuvo en campo", "Observaciones"],
                ["Objeción que quedó viva", "Herney o Yesenia", "Nota, para la siguiente cápsula"],
                ["Separó o pidió tiempo", "Yesenia", "Columna Venta o etiqueta FRÍO con fecha"],
              ].map((row) => (
                <tr key={row[0]} className="border-t border-line">
                  {row.map((cell) => (
                    <td key={cell} className="px-3 py-3 text-soft">
                      {cell}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </Shell>
  );
}
