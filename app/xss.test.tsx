import { describe, expect, it, vi } from "vitest";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { renderToStaticMarkup } from "react-dom/server";
import { ActivityFeed } from "@/components/ActivityFeed";
import { InstitutionsList } from "@/components/InstitutionsList";
import { TermsTimeline } from "@/components/TermsTimeline";
import { GrantRowView } from "@/components/GrantRowView";
import { TokenAmount } from "@/components/TokenAmount";
import type { Activity, Grant, Institution, Term } from "@/lib/api";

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

vi.mock("@/components/useTokenMetadata", () => ({
  useTokenMetadata: () => ({ symbol: "XLM", decimals: 7, name: "Stellar Lumens" }),
}));

const ROOT = join(process.cwd());
const SOURCE_DIRS = ["app", "components", "lib"];
const DANGEROUS_PATTERNS: Array<{ name: string; re: RegExp }> = [
  { name: "dangerouslySetInnerHTML", re: /dangerouslySetInnerHTML/ },
  { name: "innerHTML", re: /\.innerHTML\b/ },
  { name: "outerHTML", re: /\.outerHTML\b/ },
  { name: "document.write", re: /\bdocument\.write\b/ },
  { name: "eval()", re: /\beval\s*\(/ },
  { name: "new Function", re: /\bnew\s+Function\s*\(/ },
];

function sourceFiles(dir: string): string[] {
  const out: string[] = [];
  for (const entry of readdirSync(dir)) {
    if (entry === "node_modules" || entry === ".next" || entry === "__snapshots__") continue;
    const full = join(dir, entry);
    if (statSync(full).isDirectory()) {
      out.push(...sourceFiles(full));
    } else if (/\.(ts|tsx|js|jsx)$/.test(entry) && !/\.(test|snapshot)\.[jt]sx?$/.test(entry)) {
      out.push(full);
    }
  }
  return out;
}

describe("XSS prevention audit", () => {
  it("has no raw HTML injection or dynamic code execution in app source", () => {
    const findings: string[] = [];
    for (const dir of SOURCE_DIRS) {
      for (const file of sourceFiles(join(ROOT, dir))) {
        const text = readFileSync(file, "utf8");
        for (const { name, re } of DANGEROUS_PATTERNS) {
          if (re.test(text)) {
            findings.push(`${relative(ROOT, file)}: ${name}`);
          }
        }
      }
    }
    expect(findings).toEqual([]);
  });

  it("escapes malicious API free-text in the activity feed", () => {
    const payload = `<img src=x onerror=alert(1)>`;
    const activity: Activity[] = [
      {
        ledger: 1,
        tx_hash: `"><script>alert('tx')</script>`,
        contract: "C",
        event: "institution_registered",
        payload: { name: payload },
        seen_at: "2026-01-15T12:00:00Z",
      },
      {
        ledger: 2,
        tx_hash: "abc",
        contract: "C",
        event: `<script>alert('event')</script>`,
        payload: {},
        seen_at: "2026-01-15T12:00:00Z",
      },
    ];

    const html = renderToStaticMarkup(<ActivityFeed activity={activity} />);

    expect(html).not.toContain("<img");
    expect(html).not.toContain("<script");
    expect(html).toContain("&lt;img src=x onerror=alert(1)&gt;");
    expect(html).toContain("&lt;script&gt;alert(&#x27;event&#x27;)&lt;/script&gt;");
    expect(html).toContain("&quot;&gt;&lt;scr");
  });

  it("escapes malicious free-text fields in the institutions list", () => {
    const institution: Institution = {
      address: "GSCHOOL" + "A".repeat(49),
      payout: "GPAYOUT" + "A".repeat(49),
      name: `<svg onload=alert(1)>"Evil' University`,
      country: `<b>NG</b>`,
      status: `<img src=x onerror=alert(2)>`,
      registered_at: 1_760_000_000,
    };

    const html = renderToStaticMarkup(
      <InstitutionsList institutions={[institution]} />,
    );

    expect(html).not.toContain("<svg");
    expect(html).not.toContain("<img");
    expect(html).not.toContain("<b>");
    expect(html).toContain("&lt;svg onload=alert(1)&gt;&quot;Evil&#x27; University");
    expect(html).toContain("&lt;b&gt;NG&lt;/b&gt;");
  });

  it("escapes malicious statuses and token metadata in grant rendering", () => {
    const grant: Grant = {
      grant_id: 7,
      sponsor: `"><script>alert(1)</script>`,
      beneficiary: "GSTUDENT" + "A".repeat(48),
      institution: "GSCHOOL" + "A".repeat(49),
      token: "CTOKEN",
      term_amount: 10_000_000,
      terms_total: 4,
      next_term: 1,
      status: `<img src=x onerror=alert(1)>`,
      created_at: 1_760_000_000,
      locked_amount: 30_000_000,
    };

    const html = renderToStaticMarkup(
      <GrantRowView grant={grant} token={{ symbol: "<b>X</b>", decimals: 7 }} />,
    );

    expect(html).not.toContain("<img");
    expect(html).not.toContain("<script");
    expect(html).not.toContain("<b>X</b>");
    expect(html).toContain("&lt;img src=x onerror=alert(1)&gt;");
    expect(html).toContain("&lt;b&gt;X&lt;/b&gt;");
  });

  it("escapes malicious term statuses and token symbols", () => {
    const terms: Term[] = [
      {
        grant_id: 7,
        term_index: 0,
        status: `<script>alert(1)</script>`,
        attested_at: 1_760_000_000,
        release_after: 1_760_000_100,
      },
    ];

    const termsHtml = renderToStaticMarkup(<TermsTimeline terms={terms} />);
    expect(termsHtml).not.toContain("<script");
    expect(termsHtml).toContain("&lt;script&gt;alert(1)&lt;/script&gt;");

    const amountHtml = renderToStaticMarkup(
      <TokenAmount
        amount={1_000_000}
        metadata={{ symbol: `<img src=x onerror=alert(1)>`, decimals: 7 }}
      />,
    );
    expect(amountHtml).not.toContain("<img");
    expect(amountHtml).toContain("&lt;img src=x onerror=alert(1)&gt;");
  });
});
