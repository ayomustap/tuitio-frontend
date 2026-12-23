import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

// Guards the font loading optimisations (#144): swap display so text paints
// immediately with fallback fonts, latin subsetting, and preload for the
// critical variable font files.
describe("font loading optimisation (#144)", () => {
  const source = readFileSync(join(process.cwd(), "app/layout.tsx"), "utf8");

  it("uses font-display: swap for both fonts", () => {
    const swaps = source.match(/display:\s*["']swap["']/g) ?? [];
    expect(swaps).toHaveLength(2);
  });

  it("subsets both fonts to latin only", () => {
    const subsets = source.match(/subsets:\s*\["latin"\]/g) ?? [];
    expect(subsets).toHaveLength(2);
  });

  it("preloads the critical font files and provides fallbacks", () => {
    const preloads = source.match(/preload:\s*true/g) ?? [];
    expect(preloads).toHaveLength(2);
    expect(source).toMatch(/fallback:\s*\[/);
    expect(source).toMatch(/adjustFontFallback:\s*true/);
  });

  it("keeps fonts self-hosted through next/font rather than external link tags", () => {
    expect(source).toContain('from "next/font/google"');
    expect(source).not.toContain("fonts.googleapis.com");
  });
});
