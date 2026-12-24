import { describe, expect, it } from "vitest";
import {
  filterSentryEvent,
  isExpectedError,
  parseSampleRate,
  shouldReportError,
} from "./errorTracking";

describe("expected error filtering (#149)", () => {
  it("treats wallet rejections and cancelled signatures as expected", () => {
    const expected = [
      new Error("User declined to sign the transaction"),
      new Error("Freighter declined to sign the transaction"),
      new Error("User rejected the request"),
      new Error("Transaction was cancelled by user"),
      new Error("Signing was cancelled"),
      new Error("no address returned"),
      new Error("Freighter not installed"),
      { code: 4001, message: "rejected" },
      { name: "ACTION_REJECTED", message: "denied" },
    ];
    for (const error of expected) {
      expect(isExpectedError(error)).toBe(true);
      expect(shouldReportError(error)).toBe(false);
    }
  });

  it("reports real application failures", () => {
    const failures = [
      new Error("Cannot read properties of undefined"),
      new TypeError("fetch failed"),
      new Error("API /api/grants: 500"),
    ];
    for (const error of failures) {
      expect(isExpectedError(error)).toBe(false);
      expect(shouldReportError(error)).toBe(true);
    }
  });

  it("follows nested cause/error chains", () => {
    const wrapped = new Error("wrapper", {
      cause: new Error("User rejected the request"),
    });
    expect(isExpectedError(wrapped)).toBe(true);
  });

  it("drops Sentry events whose exceptions are all expected", () => {
    const dropped = filterSentryEvent({
      exception: {
        values: [{ type: "Error", value: "Freighter declined to sign the transaction" }],
      },
    });
    expect(dropped).toBeNull();

    const kept = filterSentryEvent({
      exception: { values: [{ type: "TypeError", value: "Cannot read properties of null" }] },
    });
    expect(kept).not.toBeNull();
  });

  it("parses sample rates safely", () => {
    expect(parseSampleRate("0.25", 0.1)).toBe(0.25);
    expect(parseSampleRate("0", 0.1)).toBe(0);
    expect(parseSampleRate("1", 0.1)).toBe(1);
    expect(parseSampleRate("2", 0.1)).toBe(0.1);
    expect(parseSampleRate("abc", 0.1)).toBe(0.1);
    expect(parseSampleRate(undefined, 0.1)).toBe(0.1);
  });
});
