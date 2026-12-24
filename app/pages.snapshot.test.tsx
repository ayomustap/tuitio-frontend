// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, waitFor } from "@testing-library/react";
import {
  isValidElement,
  cloneElement,
  type ReactElement,
  type ReactNode,
} from "react";
import { renderToStaticMarkup } from "react-dom/server";

const addr = (prefix: string) => prefix + "A".repeat(56 - prefix.length);
const ADMIN = addr("GADMIN");
const SPONSOR = addr("GSPONSOR");
const STUDENT = addr("GSTUDENT");
const SCHOOL = addr("GSCHOOL");
const NOW = 1_760_000_000;

const apiMocks = vi.hoisted(() => ({
  stats: vi.fn(),
  grants: vi.fn(),
  activity: vi.fn(),
  dueGrants: vi.fn(),
  grant: vi.fn(),
  terms: vi.fn(),
  institution: vi.fn(),
  institutions: vi.fn(),
}));

const wallet = vi.hoisted(() => ({
  address: null as string | null,
  connecting: false,
  error: null as string | null,
  connect: vi.fn(),
}));

const contractMocks = vi.hoisted(() => ({
  escrowClient: vi.fn(),
  registryClient: vi.fn(),
}));

vi.mock("next/navigation", () => ({
  useRouter: () => ({ refresh: vi.fn() }),
  notFound: () => {
    throw new Error("notFound");
  },
}));

vi.mock("next/link", async () => {
  const React = await import("react");
  return {
    default: function MockLink({
      href,
      children,
      ...props
    }: {
      href: string;
      children: React.ReactNode;
    }) {
      return React.createElement("a", { href, ...props }, children);
    },
  };
});

vi.mock("@/lib/api", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/api")>();
  return { ...actual, api: apiMocks };
});

vi.mock("@/lib/token", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/token")>();
  const token = { symbol: "XLM", decimals: 7, name: "Stellar Lumens" };
  return {
    ...actual,
    getTokenMetadata: vi.fn().mockResolvedValue(token),
    resolveTokenMetadata: vi.fn().mockResolvedValue(token),
  };
});

vi.mock("@/lib/contracts", () => contractMocks);

vi.mock("@/components/WalletProvider", () => ({
  useWallet: () => wallet,
  freighterSigner: vi.fn(() => vi.fn()),
}));

// Stateful client components import WalletProvider via a relative path; the
// alias resolves to the same module id above.

import Dashboard from "./(dashboard)/page";
import GrantDetail from "./grants/[id]/page";
import AdminPage from "./admin/page";
import InstitutionPage from "./institution/page";
import InstitutionsPage from "./institutions/page";
import PortfolioPage from "./portfolio/page";
import SponsorPage from "./sponsor/page";
import NotFound from "./not-found";
import ErrorPage from "./error";
import GlobalError from "./global-error";

const grant = {
  grant_id: 7,
  sponsor: SPONSOR,
  beneficiary: STUDENT,
  institution: SCHOOL,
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
    release_after: 1,
  },
];

const pendingTerms = [
  { grant_id: 7, term_index: 0, status: "released", attested_at: 0, release_after: 0 },
  { grant_id: 7, term_index: 1, status: "pending", attested_at: 0, release_after: 0 },
  { grant_id: 7, term_index: 2, status: "pending", attested_at: 0, release_after: 0 },
];

const institution = {
  address: SCHOOL,
  payout: addr("GPAYOUT"),
  name: "Example University",
  country: "NG",
  status: "verified",
  registered_at: NOW - 86_400 * 100,
};

const activity = [
  {
    ledger: 12345,
    tx_hash: "abc123",
    contract: "CESCOW",
    event: "term_released",
    payload: { grant_id: 7, term_index: 0 },
    seen_at: "2026-01-15T12:00:00Z",
  },
];

const stats = {
  institutions_total: 4,
  institutions_live: 3,
  grants_total: 12,
  grants_active: 5,
  terms_released: 21,
  terms_disputed: 1,
  terms_refunded: 2,
};

const dueTerm = {
  grant_id: 7,
  term_index: 1,
  release_after: NOW - 3_600,
  institution: SCHOOL,
  term_amount: 10_000_000,
  token: "CTOKEN",
};

// Resolves async Server Components into plain elements so their markup can be
// snapshotted without starting Next.js or a browser.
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

async function renderClient(
  element: ReactNode,
  ready: string | RegExp,
): Promise<string> {
  const { container } = render(<>{element}</>);
  await waitFor(() => {
    const text = container.textContent ?? "";
    if (typeof ready === "string") {
      expect(text).toContain(ready);
    } else {
      expect(text).toMatch(ready);
    }
  });
  return container.innerHTML;
}

beforeEach(() => {
  // The offline cache persists role grants in localStorage; clear it between
  // tests so a cached result from one case cannot leak into the next and mask
  // the error/empty states the following test is asserting on.
  if (typeof localStorage !== "undefined") localStorage.clear();

  wallet.address = null;
  wallet.connecting = false;
  wallet.error = null;
  wallet.connect.mockReset();

  apiMocks.stats.mockReset().mockResolvedValue(stats);
  apiMocks.grants.mockReset().mockResolvedValue([grant]);
  apiMocks.activity.mockReset().mockResolvedValue(activity);
  apiMocks.dueGrants.mockReset().mockResolvedValue([dueTerm]);
  apiMocks.grant.mockReset().mockResolvedValue(grant);
  apiMocks.terms.mockReset().mockResolvedValue(terms);
  apiMocks.institution.mockReset().mockResolvedValue(institution);
  apiMocks.institutions.mockReset().mockResolvedValue([institution]);

  contractMocks.escrowClient.mockReset();
  contractMocks.registryClient.mockReset();
});

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe("all page markup snapshots", () => {
  it("dashboard: default", async () => {
    expect(await renderPage(await Dashboard())).toMatchSnapshot();
  });

  it("dashboard: empty and backend-error state", async () => {
    apiMocks.stats.mockRejectedValue(new Error("backend down"));
    apiMocks.grants.mockRejectedValue(new Error("backend down"));
    apiMocks.activity.mockRejectedValue(new Error("backend down"));
    apiMocks.dueGrants.mockRejectedValue(new Error("backend down"));
    expect(await renderPage(await Dashboard())).toMatchSnapshot();
  });

  it("grant detail: default", async () => {
    const element = await GrantDetail({ params: Promise.resolve({ id: "7" }) });
    expect(await renderPage(element)).toMatchSnapshot();
  });

  it("grant detail: empty terms and unknown institution", async () => {
    apiMocks.terms.mockResolvedValue([]);
    apiMocks.institution.mockRejectedValue(new Error("not found"));
    const element = await GrantDetail({ params: Promise.resolve({ id: "7" }) });
    expect(await renderPage(element)).toMatchSnapshot();
  });

  it("grant detail: throws transient errors and 404s invalid or missing grants", async () => {
    apiMocks.grant.mockRejectedValueOnce(new Error("backend down"));
    await expect(
      GrantDetail({ params: Promise.resolve({ id: "7" }) }),
    ).rejects.toThrow("backend down");

    await expect(
      GrantDetail({ params: Promise.resolve({ id: "not-a-number" }) }),
    ).rejects.toThrow("notFound");

    const { ApiError } = await import("@/lib/api");
    apiMocks.grant.mockRejectedValueOnce(new ApiError(404, "/api/grants/999"));
    await expect(
      GrantDetail({ params: Promise.resolve({ id: "999" }) }),
    ).rejects.toThrow("notFound");
  });

  it("admin: default disconnected", () => {
    expect(renderToStaticMarkup(<AdminPage />)).toMatchSnapshot();
  });

  it("admin: loading permissions", () => {
    wallet.address = ADMIN;
    contractMocks.escrowClient.mockReturnValue(new Promise(() => {}));
    expect(renderToStaticMarkup(<AdminPage />)).toMatchSnapshot();
  });

  it("admin: config error", async () => {
    wallet.address = ADMIN;
    contractMocks.escrowClient.mockRejectedValue(new Error("RPC down"));
    expect(
      await renderClient(<AdminPage />, "Could not read the escrow configuration."),
    ).toMatchSnapshot();
  });

  it("admin: connected but not the admin", async () => {
    wallet.address = ADMIN;
    contractMocks.escrowClient.mockResolvedValue({
      get_config: vi.fn().mockResolvedValue({
        result: { admin: addr("GOTHERADMIN") },
      }),
    });
    expect(
      await renderClient(<AdminPage />, "This wallet cannot resolve disputes."),
    ).toMatchSnapshot();
  });

  it("admin: empty dispute queue", async () => {
    wallet.address = ADMIN;
    apiMocks.grants.mockResolvedValue([]);
    contractMocks.escrowClient.mockResolvedValue({
      get_config: vi.fn().mockResolvedValue({ result: { admin: ADMIN } }),
    });
    expect(
      await renderClient(<AdminPage />, "No disputes to resolve"),
    ).toMatchSnapshot();
  });

  it("admin: disputed terms awaiting resolution", async () => {
    wallet.address = ADMIN;
    apiMocks.terms.mockResolvedValue([
      { grant_id: 7, term_index: 1, status: "disputed", attested_at: NOW - 3_600, release_after: 0 },
    ]);
    contractMocks.escrowClient.mockResolvedValue({
      get_config: vi.fn().mockResolvedValue({ result: { admin: ADMIN } }),
    });
    expect(
      await renderClient(<AdminPage />, "Pay the institution"),
    ).toMatchSnapshot();
  });

  it("institution: default disconnected", () => {
    expect(renderToStaticMarkup(<InstitutionPage />)).toMatchSnapshot();
  });

  it("institution: loading", () => {
    wallet.address = SCHOOL;
    apiMocks.institution.mockReturnValue(new Promise(() => {}));
    apiMocks.grants.mockReturnValue(new Promise(() => {}));
    expect(renderToStaticMarkup(<InstitutionPage />)).toMatchSnapshot();
  });

  it("institution: unregistered wallet", async () => {
    wallet.address = SCHOOL;
    apiMocks.institution.mockRejectedValue(new Error("not found"));
    apiMocks.grants.mockResolvedValue([]);
    expect(
      await renderClient(<InstitutionPage />, "not a registered institution"),
    ).toMatchSnapshot();
  });

  it("institution: registered with attestable terms", async () => {
    wallet.address = SCHOOL;
    apiMocks.terms.mockResolvedValue(pendingTerms);
    expect(
      await renderClient(<InstitutionPage />, "Awaiting your attestation"),
    ).toMatchSnapshot();
  });

  it("institution: error loading grants", async () => {
    wallet.address = SCHOOL;
    apiMocks.grants.mockRejectedValue(new Error("backend down"));
    expect(
      await renderClient(<InstitutionPage />, "Could not load grants from the API."),
    ).toMatchSnapshot();
  });

  it("institutions: default", async () => {
    expect(await renderPage(await InstitutionsPage())).toMatchSnapshot();
  });

  it("institutions: empty and backend-error state", async () => {
    apiMocks.institutions.mockRejectedValue(new Error("backend down"));
    expect(await renderPage(await InstitutionsPage())).toMatchSnapshot();
  });

  it("portfolio: default disconnected", () => {
    expect(renderToStaticMarkup(<PortfolioPage />)).toMatchSnapshot();
  });

  it("portfolio: loading", () => {
    wallet.address = SPONSOR;
    apiMocks.grants.mockReturnValue(new Promise(() => {}));
    expect(renderToStaticMarkup(<PortfolioPage />)).toMatchSnapshot();
  });

  it("portfolio: empty", async () => {
    wallet.address = SPONSOR;
    apiMocks.grants.mockResolvedValue([]);
    expect(
      await renderClient(<PortfolioPage />, "You haven't funded any grants yet"),
    ).toMatchSnapshot();
  });

  it("portfolio: error", async () => {
    wallet.address = SPONSOR;
    apiMocks.grants.mockRejectedValue(new Error("backend down"));
    expect(
      await renderClient(<PortfolioPage />, "Could not load grants from the API."),
    ).toMatchSnapshot();
  });

  it("portfolio: populated with an attested term", async () => {
    wallet.address = SPONSOR;
    expect(
      await renderClient(<PortfolioPage />, "window closed — releasable"),
    ).toMatchSnapshot();
  });

  it("sponsor: default disconnected", () => {
    expect(renderToStaticMarkup(<SponsorPage />)).toMatchSnapshot();
  });

  it("sponsor: funding form with verified institutions", async () => {
    wallet.address = SPONSOR;
    expect(
      await renderClient(<SponsorPage />, "Example University (NG)"),
    ).toMatchSnapshot();
  });

  it("sponsor: empty verified-institution state", async () => {
    wallet.address = SPONSOR;
    apiMocks.institutions.mockResolvedValue([
      { ...institution, status: "pending" },
    ]);
    expect(
      await renderClient(<SponsorPage />, "No verified institutions"),
    ).toMatchSnapshot();
  });

  it("sponsor: institutions load error", async () => {
    wallet.address = SPONSOR;
    apiMocks.institutions.mockRejectedValue(new Error("backend down"));
    expect(
      await renderClient(<SponsorPage />, "Could not load institutions from the API"),
    ).toMatchSnapshot();
  });

  it("not-found page", () => {
    expect(renderToStaticMarkup(<NotFound />)).toMatchSnapshot();
  });

  it("route error page", () => {
    const error = Object.assign(new Error("boom"), { digest: "abc123" });
    expect(
      renderToStaticMarkup(<ErrorPage error={error} retry={() => {}} />),
    ).toMatchSnapshot();
  });

  it("global error page", () => {
    const error = Object.assign(new Error("boom"), { digest: "xyz789" });
    expect(
      renderToStaticMarkup(<GlobalError error={error} retry={() => {}} />),
    ).toMatchSnapshot();
  });
});
