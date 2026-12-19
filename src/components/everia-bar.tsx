import { Link } from "@tanstack/react-router";
import { AdminButton } from "@/components/everia-admin";

export function EveriaBar({
  here,
  tone = "paper",
}: {
  here: "plano" | "proyecto" | "tour" | "blog";
  tone?: "paper" | "overlay";
}) {
  const overlay = tone === "overlay";
  const active = (on: boolean) =>
    on
      ? overlay
        ? "rounded-full bg-sheet px-2.5 py-2 text-ink md:px-3"
        : "rounded-full bg-ink px-2.5 py-2 text-sheet md:px-3"
      : "rounded-full px-2.5 py-2 md:px-3";
  return (
    <header
      className={
        overlay
          ? "fixed inset-x-0 top-0 z-40 text-sheet"
          : "flex items-center justify-between gap-3 border-b border-line bg-paper px-3 py-2 text-ink md:px-5"
      }
    >
      {overlay ? <div className="absolute inset-0 bg-ink/50 backdrop-blur-md" /> : null}
      <div
        className={
          overlay
            ? "relative mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3 md:px-8"
            : "contents"
        }
      >
        <Link to="/" className="flex min-w-0 items-center gap-3">
          <img
            src="/everia/logo.png"
            alt="Everia"
            className="h-11 w-[7.6rem] shrink-0 bg-white object-cover object-[center_22%]"
          />
        </Link>
        <nav className="flex items-center gap-0.5 overflow-x-auto text-[12px] md:gap-1 md:text-sm">
          <Link to="/" className={active(here === "proyecto")}>
            Proyecto
          </Link>
          <Link to="/tour" className={active(here === "tour")}>
            Tour
          </Link>
          <Link to="/everia" className={active(here === "plano")}>
            Plano
          </Link>
          <Link to="/blog" className={active(here === "blog")}>
            Blog
          </Link>
          <AdminButton />
        </nav>
      </div>
    </header>
  );
}