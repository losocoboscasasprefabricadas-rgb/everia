import { createFileRoute } from "@tanstack/react-router";
import { EveriaBar } from "@/components/everia-bar";
import { EveriaMap } from "@/components/everia-map";
import { WhatsAppFab } from "@/components/whatsapp-fab";

export const Route = createFileRoute("/everia/")({
  head: () => ({
    meta: [
      { title: "Plano Everia · Tauramena" },
      {
        name: "description",
        content:
          "Visor de lotes de Everia en Tauramena. Área, precio y estado de cada polígono del plano.",
      },
    ],
  }),
  component: PlanoPage,
});

function PlanoPage() {
  return (
    <main className="flex h-dvh flex-col overflow-hidden bg-paper">
      <EveriaBar here="plano" />
      <EveriaMap />
      <WhatsAppFab />
    </main>
  );
}
