import { useEffect, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/tour")({
  head: () => ({
    meta: [
      { title: "Tour Everia · Tauramena" },
      {
        name: "description",
        content: "Recorrido del terreno Everia: vuelo sobre el plano y caminata por las vías.",
      },
    ],
  }),
  component: TourPage,
});

function TourPage() {
  const [Tour, setTour] = useState<null | typeof import("@/components/everia-tour").EveriaTour>(null);

  useEffect(() => {
    void import("@/components/everia-tour").then((mod) => setTour(() => mod.EveriaTour));
  }, []);

  if (!Tour) {
    return (
      <div className="grid h-dvh place-items-center bg-[#142018] text-[#faf7f2]">
        <img src="/everia/marca.jpg" alt="Everia" className="h-16 w-auto bg-white px-2 py-1" />
      </div>
    );
  }

  return <Tour />;
}
