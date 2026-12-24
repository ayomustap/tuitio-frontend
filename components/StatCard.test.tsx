// @vitest-environment jsdom
import { afterEach, describe, it, expect } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import { StatCard } from "./StatCard";

afterEach(cleanup);

describe("StatCard", () => {
  it("renders the value above its label", () => {
    const { container } = render(<StatCard label="Grants" value={12} />);
    expect(container.textContent).toBe("12Grants");
  });

  it("renders zero rather than dropping it", () => {
    render(<StatCard label="Terms released" value={0} />);
    expect(screen.getByText("0")).toBeDefined();
  });

  it("accepts a preformatted string value", () => {
    render(<StatCard label="In escrow" value="150 XLM" />);
    expect(screen.getByText("150 XLM")).toBeDefined();
  });
});
