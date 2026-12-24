import { describe, it, expect } from "vitest";
import { existsSync } from "node:fs";
import { renderToStaticMarkup } from "react-dom/server";
import DashboardLoading from "./loading";

describe("dashboard loading state", () => {
  it("announces itself as busy and keeps the page heading", () => {
    const html = renderToStaticMarkup(<DashboardLoading />);
    expect(html).toContain('role="status"');
    expect(html).toContain('aria-busy="true"');
    expect(html).toContain("Dashboard</h1>");
  });

  it("is scoped to the dashboard, so other routes keep their status codes", () => {
    // A root-level loading.tsx would stream a 200 before /grants/[id] could
    // call notFound().
    expect(existsSync(new URL("../loading.tsx", import.meta.url))).toBe(false);
  });
});
