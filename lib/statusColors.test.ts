import { readdirSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { TERM_STATUS_STYLE } from "./format";

const read = (path: string) => readFileSync(new URL(`../${path}`, import.meta.url), "utf8");

/** WCAG 2.x relative luminance of a #rrggbb colour. */
function luminance(hex: string): number {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrast(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

/** The --status-* declarations inside the block opened by `selector`. */
function palette(selector: string): Map<string, string> {
  const css = read("app/globals.css");
  const blocks = css.split("}").filter((block) => block.includes(`${selector} {`));
  const entries = blocks.flatMap((block) =>
    [...block.matchAll(/--status-([\w-]+):\s*(#[0-9a-f]{6});/g)].map(
      (m) => [m[1], m[2]] as const,
    ),
  );
  return new Map(entries);
}

const STATUSES = ["pending", "attested", "disputed", "released", "refunded", "releasable"];

describe.each([
  ["dark", ":root"],
  ["light", '[data-theme="light"]'],
])("%s status palette", (_theme, selector) => {
  const colors = palette(selector);

  it.each(STATUSES)("%s text meets WCAG AA on its badge", (status) => {
    const fg = colors.get(status);
    const bg = colors.get(`${status}-bg`);
    expect(fg && bg, `both ${status} colours are defined`).toBeTruthy();
    expect(contrast(fg!, bg!)).toBeGreaterThanOrEqual(4.5);
  });
});

it("styles each term status with its own theme tokens", () => {
  for (const [status, style] of Object.entries(TERM_STATUS_STYLE)) {
    expect(style).toBe(`bg-status-${status}-bg text-status-${status}`);
  }
});

it("has no white-on-colour button below WCAG AA", () => {
  // Tailwind's emerald, sky and red are too light for white text below 700.
  const dir = new URL("../components/", import.meta.url);
  for (const name of readdirSync(dir)) {
    const tooLight = read(`components/${name}`)
      .split("\n")
      .filter((line) => line.includes("text-white"))
      .filter((line) => /bg-(emerald|sky|red)-(400|500|600)(?![\d/])/.test(line));
    expect(tooLight, name).toEqual([]);
  }
});
