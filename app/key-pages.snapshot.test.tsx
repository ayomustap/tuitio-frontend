import { describe, expect, it, vi } from "vitest";
import { isValidElement, cloneElement, type ReactElement, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ refresh: vi.fn() }),
  notFound: () => {
    throw new Error("notFound");
  },
}));

vi.mock("@/lib/api", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/api")>();
  const NOW = 1_760_000_000;
  const grant = {
    grant_id: 7,
    sponsor: "GSPONSORAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA",
    beneficiary: "GSTUDENTAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA",
    institution: "GSCHOOLAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA",
    token: "CTOKEN",
    term_amount: 10_000_000,
    terms_total: 4,
    next_term: 1,
    status: "active",
    created_at: NOW - 86_400 * 10,
    locked_amount: 30_000_000,
  };
  const terms = [
    {
      grant_id: 7,
      term_index: 0,
      status: "released",
      attested_at: NOW - 86_400 * 8,
      release_after: NOW - 86_400 * 6,
    },
    {
      grant_id: 7,
      term_index: 1,
      status: "attested",
      attested_at: NOW - 3_600,
      release_after: NOW + 3_600,
    },
    {
      grant_id: 7,
      term_index: 2,
      status: "pending",
      attested_at: 0,
      release_after: 0,
    },
  ];
  const dueTerm = {
    grant_id: 7,
    term_index: 1,
    release_after: NOW - 3_600,
    institution: grant.institution,
    term_amount: grant.term_amount,
    token: grant.token,
  };
  return {
    ...actual,
    api: {
      stats: vi.fn().mockResolvedValue({
        institutions_total: 4,
        institutions_live: 3,
        grants_total: 12,
        grants_active: 5,
        terms_released: 21,
        terms_disputed: 1,
        terms_refunded: 2,
      }),
      grants: vi.fn().mockResolvedValue([grant]),
      activity: vi.fn().mockResolvedValue([
        {
          ledger: 12345,
          tx_hash: "abc123",
          contract: "CESCOW",
          event: "term_released",
          payload: { grant_id: 7, term_index: 0 },
          seen_at: "2026-01-15T12:00:00Z",
        },
      ]),
      dueGrants: vi.fn().mockResolvedValue([dueTerm]),
      grant: vi.fn().mockResolvedValue(grant),
      terms: vi.fn().mockResolvedValue(terms),
      institution: vi.fn().mockResolvedValue({
        address: grant.institution,
        payout: "GPAYOUT",
        name: "Example University",
        country: "NG",
        status: "verified",
        registered_at: NOW - 86_400 * 100,
      }),
    },
  };
});

vi.mock("@/lib/token", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/token")>();
  return {
    ...actual,
    getTokenMetadata: vi.fn().mockResolvedValue({
      symbol: "XLM",
      decimals: 7,
      name: "Stellar Lumens",
    }),
  };
});

import Dashboard from "./(dashboard)/page";
import GrantDetail from "./grants/[id]/page";
import PortfolioPage from "./portfolio/page";

// Resolves async Server Components into plain elements so the rendered markup
// can be snapshotted without starting Next.js or a browser.
async function resolveAsync(
  node: ReactNode,
): Promise<{ node: ReactNode; changed: boolean }> {
  if (Array.isArray(node)) {
    let changed = false;
    const children: ReactNode[] = [];
    for (const child of node) {
      const resolved = await resolveAsync(child);
      children.push(resolved.node);
      changed ||= resolved.changed;
    }
    return { node: changed ? children : node, changed };
  }
  if (!isValidElement(node)) return { node, changed: false };

  const type = node.type as unknown;
  if (
    typeof type === "function" &&
    (type as { constructor?: { name?: string } }).constructor?.name === "AsyncFunction"
  ) {
    const result = await (type as (props: unknown) => Promise<ReactNode>)(node.props);
    const resolved = await resolveAsync(result);
    return { node: resolved.node, changed: true };
  }

  const props = node.props as { children?: ReactNode };
  if (props.children === undefined) return { node, changed: false };
  const child = await resolveAsync(props.children);
  if (!child.changed) return { node, changed: false };
  return {
    node: cloneElement(
      node as ReactElement<{ children?: ReactNode }>,
      undefined,
      child.node,
    ),
    changed: true,
  };
}

async function renderPage(element: ReactNode): Promise<string> {
  const resolved = await resolveAsync(element);
  return renderToStaticMarkup(resolved.node as ReactElement);
}

describe("key page markup snapshots", () => {
  it("dashboard", async () => {
    const html = await renderPage(await Dashboard());
    expect(html).toMatchSnapshot();
  });

  it("grant detail", async () => {
    const html = await renderPage(
      await GrantDetail({ params: Promise.resolve({ id: "7" }) }),
    );
    expect(html).toMatchSnapshot();
  });

  it("portfolio", async () => {
    const html = await renderPage(PortfolioPage());
    expect(html).toMatchSnapshot();
  });
});
