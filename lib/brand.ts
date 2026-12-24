// Brand constants shared by the favicon and social-share images, so the mark
// stays identical everywhere it is drawn. The colours and door-shaped mark come
// from public/banner.svg.

export const BRAND = {
  green: "#22c55e",
  ink: "#0a0a0a",
  text: "#ededed",
  muted: "#a3a3a3",
} as const;

export const SHARE_IMAGE_SIZE = { width: 1200, height: 630 } as const;

/**
 * Base URL for absolute share-image links. Returns undefined when unset so
 * Next.js can apply its own default (the deployment URL on Vercel).
 */
export function siteUrl(raw: string | undefined): URL | undefined {
  const trimmed = raw?.trim();
  return trimmed ? new URL(trimmed) : undefined;
}
