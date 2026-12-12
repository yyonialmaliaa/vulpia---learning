import Image from "next/image";

/**
 * Pose Foxy dan kapan dipakai:
 * wave menyapa, backpack siap belajar, teach memberi arahan, cheer saat semuanya beres,
 * thinking saat bingung atau tidak ketemu, sleep saat masih kosong atau libur, face untuk hiasan kecil.
 */
const SOURCES = {
  wave: { src: "/foxy/foxy-wave.png", width: 900, height: 886 },
  face: { src: "/foxy/foxy-face.png", width: 400, height: 353 },
  backpack: { src: "/foxy/foxy-backpack.png", width: 482, height: 536 },
  teach: { src: "/foxy/foxy-teach.png", width: 508, height: 554 },
  cheer: { src: "/foxy/foxy-cheer.png", width: 483, height: 551 },
  thinking: { src: "/foxy/foxy-thinking.png", width: 472, height: 531 },
  sleep: { src: "/foxy/foxy-sleep.png", width: 517, height: 384 },
};

export type FoxyPose = keyof typeof SOURCES;

export function Foxy({
  variant = "wave",
  className,
  sizes = "(min-width: 1024px) 420px, 60vw",
  eager = false,
  alt = "Foxy, maskot Vulpia Learning",
}: {
  variant?: FoxyPose;
  className?: string;
  sizes?: string;
  /** Untuk gambar utama di atas lipatan (LCP) */
  eager?: boolean;
  alt?: string;
}) {
  return (
    <Image
      {...SOURCES[variant]}
      alt={alt}
      sizes={sizes}
      loading={eager ? "eager" : undefined}
      fetchPriority={eager ? "high" : undefined}
      className={className}
    />
  );
}
