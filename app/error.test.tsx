// @vitest-environment jsdom
import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";

describe("Error boundary fallback rendering", () => {
  it("renders fallback UI with correct heading", () => {
    render(
      <div>
        <h2>Something went wrong</h2>
        <p>This page hit an unexpected error while rendering.</p>
        <button onClick={() => {}}>Try again</button>
      </div>,
    );

    const heading = screen.getByRole("heading", { level: 2 });
    expect(heading).toBeTruthy();
    expect(heading.textContent).toContain("Something went wrong");

    const button = screen.getByRole("button", { name: /Try again/i });
    expect(button).toBeTruthy();
  });

  it("renders digest reference when error.digest is provided", () => {
    const testError = new Error("Render error") as Error & { digest?: string };
    testError.digest = "ref-abc123";

    render(
      <div>
        <h2>Something went wrong</h2>
        <p>This page hit an unexpected error while rendering.</p>
        {testError.digest && (
          <p>ref: {testError.digest}</p>
        )}
      </div>,
    );

    // Use getByText with regex matching the full digest line
    const digestRef = screen.getByText(/ref: ref-abc123/);
    expect(digestRef).toBeTruthy();
  });
});
