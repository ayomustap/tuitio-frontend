// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";

const { prefetchGrantDetail, prefetchRoute } = vi.hoisted(() => ({
  prefetchGrantDetail: vi.fn().mockResolvedValue({}),
  prefetchRoute: vi.fn(),
}));

vi.mock("@/lib/prefetch", () => ({ prefetchGrantDetail, prefetchRoute }));
vi.mock("next/link", async () => {
  const React = await import("react");
  return {
    default: function MockLink({
      href,
      children,
      prefetch: _prefetch,
      ...props
    }: {
      href: string;
      children: React.ReactNode;
      prefetch?: boolean;
      [key: string]: unknown;
    }) {
      void _prefetch;
      return React.createElement("a", { href, ...props }, children);
    },
  };
});

import { GrantLink } from "./GrantLink";

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe("GrantLink prefetching (#143)", () => {
  it("prefetches grant data and the route on hover, focus and touch", () => {
    render(<GrantLink grantId={7}>Grant #7</GrantLink>);
    const link = screen.getByRole("link", { name: "Grant #7" });
    expect(link.getAttribute("href")).toBe("/grants/7");

    fireEvent.mouseEnter(link);
    expect(prefetchGrantDetail).toHaveBeenCalledWith(7);
    expect(prefetchRoute).toHaveBeenCalledWith("/grants/7");

    fireEvent.focus(link);
    fireEvent.touchStart(link);
    expect(prefetchGrantDetail.mock.calls.length).toBeGreaterThanOrEqual(3);
  });
});
