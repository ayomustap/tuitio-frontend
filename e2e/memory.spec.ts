import { test, expect, type Page } from "@playwright/test";

// Memory profiling for the dashboard (#146).
//
// The dashboard mounts the live activity SSE stream, the backend status poller,
// and the token metadata loaders. Navigating away must close the stream and
// clear polling timers; repeated navigation must not grow the JS heap without
// bound. The test instruments EventSource and reads V8 heap metrics over CDP.

interface EventSourceStats {
  created: number;
  closed: number;
  active: number;
}

async function installEventSourceProbe(page: Page): Promise<void> {
  await page.addInitScript(() => {
    const NativeEventSource = window.EventSource;
    if (!NativeEventSource) return;
    const stats = { created: 0, closed: 0, active: 0 };
    (window as unknown as { __esStats: typeof stats }).__esStats = stats;

    class TrackedEventSource extends NativeEventSource {
      private countedClosed = false;
      constructor(url: string | URL, init?: EventSourceInit) {
        super(url, init);
        stats.created += 1;
        stats.active += 1;
      }
      close(): void {
        if (!this.countedClosed) {
          this.countedClosed = true;
          stats.closed += 1;
          stats.active = Math.max(0, stats.active - 1);
        }
        super.close();
      }
    }

    Object.defineProperty(window, "EventSource", {
      value: TrackedEventSource,
      writable: true,
      configurable: true,
    });
  });
}

async function eventSourceStats(page: Page): Promise<EventSourceStats> {
  return page.evaluate(() => {
    const stats = (window as unknown as { __esStats?: EventSourceStats }).__esStats;
    return stats ?? { created: 0, closed: 0, active: 0 };
  });
}

async function collectHeapBytes(page: Page): Promise<number> {
  const session = await page.context().newCDPSession(page);
  await session.send("Performance.enable");
  await session.send("HeapProfiler.collectGarbage").catch(() => {});
  const { metrics } = await session.send("Performance.getMetrics");
  await session.detach();
  return metrics.find((metric) => metric.name === "JSHeapUsedSize")?.value ?? 0;
}

async function gotoDashboard(page: Page): Promise<void> {
  await page.goto("/", { waitUntil: "load" });
  await expect(page.getByRole("heading", { name: "Dashboard", level: 1 })).toBeVisible();
}

test("dashboard closes SSE streams on navigation and keeps heap growth bounded", async ({
  page,
}) => {
  test.setTimeout(120_000);
  const pageErrors: string[] = [];
  page.on("pageerror", (error) => pageErrors.push(error.message));
  await installEventSourceProbe(page);

  await gotoDashboard(page);
  // Let the SSE connection, status probe, and metadata fetch settle.
  await page.waitForTimeout(1000);
  const initialHeap = await collectHeapBytes(page);
  const initialStats = await eventSourceStats(page);

  for (let i = 0; i < 8; i += 1) {
    await page.getByRole("link", { name: "Institutions" }).click();
    await expect(page.getByRole("heading", { name: "Institutions", level: 1 })).toBeVisible();
    // Leaving the dashboard must unmount the feed and close its EventSource.
    await expect
      .poll(async () => (await eventSourceStats(page)).active, { timeout: 5_000 })
      .toBe(0);

    await page.getByRole("link", { name: "Dashboard" }).click();
    await expect(page.getByRole("heading", { name: "Dashboard", level: 1 })).toBeVisible();
  }

  await page.waitForTimeout(1000);
  const stats = await eventSourceStats(page);
  const finalHeap = await collectHeapBytes(page);

  // No leaked streams: each visit creates one stream and closes it on leave,
  // so at most the currently mounted dashboard holds one connection open.
  expect(stats.active).toBeLessThanOrEqual(1);
  expect(stats.created).toBeGreaterThan(0);
  expect(stats.closed).toBeGreaterThanOrEqual(stats.created - 1);
  expect(stats.created).toBeGreaterThan(initialStats.created);

  // Allow normal V8 variance, but fail on a clear leak (e.g. old effect state
  // or event handlers retained across navigations).
  const allowedGrowth = Math.max(8 * 1024 * 1024, initialHeap * 0.75);
  expect(finalHeap - initialHeap).toBeLessThan(allowedGrowth);
  expect(pageErrors).toEqual([]);
});

test("dashboard reaches a stable heap after repeated full reloads", async ({ page }) => {
  test.setTimeout(120_000);
  await installEventSourceProbe(page);

  await gotoDashboard(page);
  await page.waitForTimeout(750);
  const baseline = await collectHeapBytes(page);

  for (let i = 0; i < 5; i += 1) {
    await page.reload({ waitUntil: "load" });
    await expect(page.getByRole("heading", { name: "Dashboard", level: 1 })).toBeVisible();
    await page.waitForTimeout(500);
  }

  const finalHeap = await collectHeapBytes(page);
  const stats = await eventSourceStats(page);
  expect(stats.active).toBeLessThanOrEqual(1);
  expect(finalHeap - baseline).toBeLessThan(Math.max(8 * 1024 * 1024, baseline * 0.75));
});
