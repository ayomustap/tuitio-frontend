import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { BRAND, siteUrl } from "./brand";

const file = (path: string) => readFileSync(new URL(`../${path}`, import.meta.url));

describe("favicon", () => {
  const svg = file("app/icon.svg").toString("utf8");

  it("draws the brand mark in the brand colours", () => {
    expect(svg).toContain(BRAND.green);
    expect(svg).toContain(BRAND.ink);
  });

  it("adapts to the browser's light colour scheme", () => {
    expect(svg).toContain("prefers-color-scheme: light");
  });

  it("ships an .ico with 16, 32 and 48 pixel images", () => {
    const ico = file("app/favicon.ico");
    expect([ico.readUInt16LE(0), ico.readUInt16LE(2)]).toEqual([0, 1]);
    const sizes = Array.from({ length: ico.readUInt16LE(4) }, (_, i) => ico[6 + i * 16]);
    expect(sizes).toEqual([16, 32, 48]);
  });
});

describe("siteUrl", () => {
  it("leaves the default to Next.js when unset or blank", () => {
    expect(siteUrl(undefined)).toBeUndefined();
    expect(siteUrl("  ")).toBeUndefined();
  });

  it("parses a configured origin", () => {
    expect(siteUrl(" https://tuitio.example ")?.origin).toBe("https://tuitio.example");
  });
});
