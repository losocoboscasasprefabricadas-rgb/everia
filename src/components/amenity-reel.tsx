import { useEffect, useRef } from "react";

const FEATURED = [
  {
    id: "piscina",
    title: "Piscina",
    line: "Agua clara, palmas y tarde de sabana. Es la zona húmeda del proyecto, no la obra de hoy.",
    video: "/everia/amenidades/piscina-vivo.mp4",
  },
  {
    id: "juegos",
    title: "Parque infantil",
    line: "Resbaladeros, resortes y niños en el parque. El conteo de juegos se confirma antes de pautarlo.",
    video: "/everia/amenidades/juegos-vivo.mp4",
  },
  {
    id: "fogata",
    title: "Fogata",
    line: "Círculo de fuego, banca y luz cálida. La zona de encuentro del proyecto, de noche.",
    video: "/everia/amenidades/fogata-vivo.mp4",
  },
] as const;

const GALLERY = [
  {
    id: "porteria",
    title: "Portería",
    video: "/everia/amenidades/porteria.mp4",
    still: "/everia/amenidades/porteria.jpg",
  },
  {
    id: "salon",
    title: "Salón",
    video: "/everia/amenidades/salon.mp4",
    still: "/everia/amenidades/salon.jpg",
  },
  {
    id: "sendero",
    title: "Senderos",
    video: "/everia/amenidades/sendero.mp4",
    still: "/everia/amenidades/sendero.jpg",
  },
] as const;

export function LoopFilm({ src, className, poster }: { src: string; className?: string; poster?: string }) {
  const ref = useRef<HTMLVideoElement>(null);
  useEffect(() => {
    const video = ref.current;
    if (!video) return;
    video.muted = true;
    video.defaultMuted = true;
    const play = () => void video.play().catch(() => {});
    const io = new IntersectionObserver(
      ([entry]) => {
        if (entry?.isIntersecting) play();
        else video.pause();
      },
      { threshold: 0.2 },
    );
    io.observe(video);
    play();
    return () => io.disconnect();
  }, [src]);
  return (
    <video
      ref={ref}
      src={src}
      poster={poster}
      muted
      loop
      autoPlay
      playsInline
      controls={false}
      controlsList="nodownload nofullscreen noremoteplayback"
      disablePictureInPicture
      disableRemotePlayback
      preload="auto"
      onContextMenu={(event) => event.preventDefault()}
      className={className}
    />
  );
}

export function AmenityReel() {
  return (
    <div className="mt-10" onContextMenu={(event) => event.preventDefault()}>
      <div className="grid gap-4">
        {FEATURED.map((scene) => (
          <article key={scene.id} className="overflow-hidden bg-ink text-sheet">
            <div className="relative aspect-video">
              <LoopFilm src={scene.video} className="absolute inset-0 h-full w-full object-cover" />
            </div>
            <div className="px-4 py-4 md:px-6 md:py-5">
              <h3 className="font-display text-3xl leading-none md:text-4xl">{scene.title}</h3>
              <p className="mt-2 max-w-2xl text-base text-sheet/85 md:text-lg">{scene.line}</p>
            </div>
          </article>
        ))}
      </div>
      <p className="mt-8 text-xs tracking-[0.22em] text-gold uppercase">Galería</p>
      <div className="mt-3 grid grid-cols-3 gap-2">
        {GALLERY.map((item) => (
          <figure key={item.id} className="relative overflow-hidden bg-ink">
            <LoopFilm
              src={item.video}
              poster={item.still}
              className="aspect-[4/3] w-full object-cover"
            />
            <figcaption className="absolute inset-x-0 bottom-0 bg-ink/75 px-2 py-1 text-[11px] tracking-wide text-sheet uppercase">
              {item.title}
            </figcaption>
          </figure>
        ))}
      </div>
    </div>
  );
}
