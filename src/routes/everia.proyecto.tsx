import { createFileRoute, redirect } from "@tanstack/react-router";

export const Route = createFileRoute("/everia/proyecto")({
  beforeLoad: () => {
    throw redirect({ to: "/" });
  },
});
