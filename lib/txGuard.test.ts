import { describe, it, expect } from "vitest";
import { createTxGate } from "./txGuard";

describe("createTxGate", () => {
  it("allows only one acquirer until the gate is released", () => {
    const gate = createTxGate();

    expect(gate.busy).toBe(false);
    expect(gate.tryAcquire()).toBe(true);
    expect(gate.busy).toBe(true);
    expect(gate.tryAcquire()).toBe(false);
    expect(gate.tryAcquire()).toBe(false);

    gate.release();

    expect(gate.busy).toBe(false);
    expect(gate.tryAcquire()).toBe(true);
  });

  it("can be released more than once without unlocking an unrelated acquire", () => {
    const gate = createTxGate();

    expect(gate.tryAcquire()).toBe(true);
    gate.release();
    gate.release();
    expect(gate.tryAcquire()).toBe(true);
    expect(gate.tryAcquire()).toBe(false);
  });

  it("keeps separate gates independent", () => {
    const first = createTxGate();
    const second = createTxGate();

    expect(first.tryAcquire()).toBe(true);
    expect(second.tryAcquire()).toBe(true);
    expect(first.tryAcquire()).toBe(false);
    expect(second.tryAcquire()).toBe(false);
  });
});
