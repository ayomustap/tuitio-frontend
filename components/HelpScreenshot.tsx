import Image from "next/image";

/** Annotated interface screenshot used in the in-app help guides. */
export function HelpScreenshot({
  src,
  alt,
  caption,
  width,
  height,
}: {
  src: string;
  alt: string;
  caption: string;
  width: number;
  height: number;
}) {
  return (
    <figure className="my-5 overflow-hidden rounded-lg border border-neutral-800 bg-neutral-900/50">
      <Image
        src={src}
        alt={alt}
        width={width}
        height={height}
        unoptimized
        className="h-auto w-full"
      />
      <figcaption className="border-t border-neutral-800 px-4 py-2 text-xs text-neutral-400">
        {caption}
      </figcaption>
    </figure>
  );
}
