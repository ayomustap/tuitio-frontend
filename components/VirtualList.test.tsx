// @vitest-environment jsdom
import { afterEach, describe, expect, it } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { computeVirtualRange, VirtualList } from "./VirtualList";

afterEach(() => {
  cleanup();
});

const items = Array.from({ length: 100 }, (_, i) => `Item ${i}`);

describe("computeVirtualRange (#142)", () => {
  it("renders only the viewport slice plus overscan", () => {
    expect(
      computeVirtualRange({
        count: 100,
        scrollTop: 0,
        viewportHeight: 200,
        estimateSize: 40,
        overscan: 2,
      }),
    ).toEqual({ start: 0, end: 9 });
  });

  it("moves the window as the list scrolls and clamps at the end", () => {
    expect(
      computeVirtualRange({
        count: 100,
        scrollTop: 4000,
        viewportHeight: 200,
        estimateSize: 40,
        overscan: 2,
      }),
    ).toEqual({ start: 98, end: 100 });
  });

  it("handles empty lists without negative bounds", () => {
    expect(
      computeVirtualRange({
        count: 0,
        scrollTop: 500,
        viewportHeight: 200,
        estimateSize: 40,
      }),
    ).toEqual({ start: 0, end: 0 });
  });
});

describe("VirtualList (#142)", () => {
  it("renders small lists in full with no virtualized wrapper", () => {
    render(
      <VirtualList
        items={items.slice(0, 5)}
        estimateSize={40}
        threshold={10}
        getKey={(item) => item}
        renderItem={(item) => <div data-testid="row">{item}</div>}
      />,
    );
    expect(screen.getAllByTestId("row")).toHaveLength(5);
    expect(document.querySelector('[data-virtualized="true"]')).toBeNull();
  });

  it("renders a bounded window for large lists and updates on scroll", () => {
    render(
      <VirtualList
        items={items}
        estimateSize={40}
        maxHeight={200}
        overscan={2}
        threshold={10}
        getKey={(item) => item}
        renderItem={(item) => <div data-testid="row">{item}</div>}
      />,
    );
    const rows = screen.getAllByTestId("row");
    expect(rows).toHaveLength(9);
    expect(screen.queryByText("Item 50")).toBeNull();

    const container = document.querySelector('[data-virtualized="true"]') as HTMLElement;
    expect(container).toBeTruthy();
    container.scrollTop = 2000;
    fireEvent.scroll(container);

    expect(screen.getAllByTestId("row").length).toBeLessThan(20);
    expect(screen.getByText("Item 50")).toBeTruthy();
    expect(screen.queryByText("Item 0")).toBeNull();
  });
});
