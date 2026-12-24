import { describe, expect, it } from "vitest";
import { isValidElement, type ReactElement, type ReactNode } from "react";
import { t, tCode, tPlural, tRich } from "./i18n";
import { en } from "./i18n/en";

describe("t", () => {
  it("returns the message for a key", () => {
    expect(t("nav.dashboard")).toBe("Dashboard");
  });

  it("fills every placeholder, including zero", () => {
    expect(t("common.grantTerm", { grant: 7, term: 0 })).toBe("Grant #7, term 0");
  });

  it("leaves a placeholder visible when no value is supplied", () => {
    expect(t("common.grantNumber")).toBe("Grant #{grant}");
  });
});

describe("tRich", () => {
  it("puts elements where the message places them", () => {
    const parts = tRich("queue.to", { institution: "GABC" });
    expect(parts[0]).toBe("to ");
    const node = parts[1] as ReactElement<{ children: ReactNode }>;
    expect(isValidElement(node)).toBe(true);
    expect(node.props.children).toBe("GABC");
  });
});

it("chooses the plural form by count", () => {
  expect([0, 1, 2].map((n) => tPlural("sweep.term", n))).toEqual(["terms", "term", "terms"]);
});

it("falls back to the raw code for an unknown status", () => {
  expect(tCode("termStatus", "released")).toBe("Released to institution");
  expect(tCode("activity", "brand_new_event")).toBe("brand_new_event");
  expect(tCode("grantStatus", "toString")).toBe("toString");
});

it("has no empty messages or malformed placeholders", () => {
  for (const [key, message] of Object.entries(en)) {
    expect(message.trim(), key).not.toBe("");
    expect(message.replace(/\{\w+\}/g, ""), key).not.toMatch(/[{}]/);
  }
});
