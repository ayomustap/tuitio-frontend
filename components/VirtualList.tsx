"use client";

// Lightweight dependency-free windowed list. Small datasets render exactly as
// before (all rows in the caller's markup); once a list grows past `threshold`,
// only the visible slice plus an overscan buffer is rendered, with spacer rows
// preserving the scroll height. This keeps long grant/activity/institution
// lists responsive without pulling in a virtualization dependency.

import {
  Fragment,
  useState,
  type CSSProperties,
  type ReactNode,
  type UIEvent,
} from "react";

export const DEFAULT_VIRTUALIZE_THRESHOLD = 40;
export const DEFAULT_VIRTUAL_OVERSCAN = 5;
export const DEFAULT_VIRTUAL_MAX_HEIGHT = 640;

export interface VirtualRangeInput {
  count: number;
  scrollTop: number;
  viewportHeight: number;
  estimateSize: number;
  overscan?: number;
}

export interface VirtualRange {
  start: number;
  end: number;
}

/** Pure visible-range math so windowing can be unit-tested without layout. */
export function computeVirtualRange({
  count,
  scrollTop,
  viewportHeight,
  estimateSize,
  overscan = DEFAULT_VIRTUAL_OVERSCAN,
}: VirtualRangeInput): VirtualRange {
  const total = Math.max(0, Math.floor(count));
  const size = estimateSize > 0 ? estimateSize : 1;
  const safeOverscan = Math.max(0, Math.floor(overscan));
  const top = Math.max(0, scrollTop);
  const viewport = Math.max(0, viewportHeight);

  const firstVisible = Math.floor(top / size);
  const start = Math.min(
    total,
    Math.max(0, firstVisible - safeOverscan),
  );
  const visibleCount = Math.ceil(viewport / size) + safeOverscan * 2;
  const end = Math.min(total, Math.max(start, start + visibleCount));

  return { start, end };
}

export interface VirtualListProps<T> {
  items: readonly T[];
  renderItem: (item: T, index: number) => ReactNode;
  getKey?: (item: T, index: number) => string | number;
  /** Estimated height of one row in px. */
  estimateSize: number;
  /** Lists at or below this length render in full. */
  threshold?: number;
  overscan?: number;
  /** Max height of the scroll viewport once virtualization is active. */
  maxHeight?: number;
  className?: string;
  as?: "div" | "ul" | "ol";
  ariaLabel?: string;
}

export function VirtualList<T>({
  items,
  renderItem,
  getKey,
  estimateSize,
  threshold = DEFAULT_VIRTUALIZE_THRESHOLD,
  overscan = DEFAULT_VIRTUAL_OVERSCAN,
  maxHeight = DEFAULT_VIRTUAL_MAX_HEIGHT,
  className,
  as = "div",
  ariaLabel,
}: VirtualListProps<T>) {
  const [scrollTop, setScrollTop] = useState(0);
  const [viewportHeight, setViewportHeight] = useState(maxHeight);
  const virtualized = items.length > threshold;
  const Tag = as;

  if (!virtualized) {
    return (
      <Tag className={className} aria-label={ariaLabel}>
        {items.map((item, index) => (
          <Fragment key={getKey ? getKey(item, index) : index}>
            {renderItem(item, index)}
          </Fragment>
        ))}
      </Tag>
    );
  }

  const { start, end } = computeVirtualRange({
    count: items.length,
    scrollTop,
    viewportHeight,
    estimateSize,
    overscan,
  });
  const topHeight = start * estimateSize;
  const bottomHeight = Math.max(0, (items.length - end) * estimateSize);
  const containerStyle: CSSProperties = {
    maxHeight,
    overflowY: "auto",
  };

  function onScroll(event: UIEvent<HTMLElement>) {
    const el = event.currentTarget;
    setScrollTop(el.scrollTop);
    const measured = el.clientHeight;
    if (measured > 0 && measured !== viewportHeight) setViewportHeight(measured);
  }

  const spacerStyle: CSSProperties = { marginTop: 0, marginBottom: 0 };
  const isList = as === "ul" || as === "ol";
  const topSpacer = topHeight > 0 ? (
    isList ? (
      <li
        aria-hidden="true"
        style={{ ...spacerStyle, height: topHeight, padding: 0, border: 0 }}
      />
    ) : (
      <div aria-hidden="true" style={{ ...spacerStyle, height: topHeight }} />
    )
  ) : null;
  const bottomSpacer = bottomHeight > 0 ? (
    isList ? (
      <li
        aria-hidden="true"
        style={{ ...spacerStyle, height: bottomHeight, padding: 0, border: 0 }}
      />
    ) : (
      <div aria-hidden="true" style={{ ...spacerStyle, height: bottomHeight }} />
    )
  ) : null;

  const visible = items.slice(start, end);

  return (
    <Tag
      className={className}
      style={containerStyle}
      onScroll={onScroll}
      aria-label={ariaLabel}
      data-virtualized="true"
    >
      {topSpacer}
      {visible.map((item, offset) => {
        const index = start + offset;
        return (
          <Fragment key={getKey ? getKey(item, index) : index}>
            {renderItem(item, index)}
          </Fragment>
        );
      })}
      {bottomSpacer}
    </Tag>
  );
}
