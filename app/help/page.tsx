import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Help — Tuitio",
  description: "Step-by-step guides for sponsors and institutions using Tuitio.",
};

const guides = [
  {
    href: "/help/sponsors",
    title: "For sponsors",
    description:
      "Connect a wallet, fund a grant, monitor progress, dispute a false attestation, and release funds.",
  },
  {
    href: "/help/institutions",
    title: "For institutions",
    description:
      "Register, get verified, attest completed terms, manage your payout address, and handle disputes. Includes a glossary of escrow terms.",
  },
];

export default function HelpPage() {
  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Help centre</h1>
        <p className="mt-2 max-w-2xl text-sm text-neutral-400">
          Plain-language guides for the two sides of a Tuitio grant. Every guide
          includes screenshots, step-by-step instructions, and what to expect
          on-chain.
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        {guides.map((guide) => (
          <Link
            key={guide.href}
            href={guide.href}
            className="rounded-lg border border-neutral-800 bg-neutral-900/50 p-5 transition hover:border-neutral-600"
          >
            <h2 className="text-lg font-medium">{guide.title}</h2>
            <p className="mt-2 text-sm text-neutral-400">{guide.description}</p>
            <span className="mt-4 inline-block text-xs text-sky-400">
              Read the guide →
            </span>
          </Link>
        ))}
      </div>

      <section className="rounded-lg border border-neutral-800 bg-neutral-900/50 p-5 text-sm text-neutral-400">
        <h2 className="text-base font-medium text-neutral-100">Need a quick reminder?</h2>
        <ul className="mt-2 list-disc space-y-1 pl-5">
          <li>
            Sponsors: open{" "}
            <Link href="/sponsor" className="text-sky-400 underline decoration-dotted">
              Fund a grant
            </Link>{" "}
            and{" "}
            <Link href="/portfolio" className="text-sky-400 underline decoration-dotted">
              My grants
            </Link>
            .
          </li>
          <li>
            Institutions: open the{" "}
            <Link href="/institution" className="text-sky-400 underline decoration-dotted">
              Institution dashboard
            </Link>{" "}
            to see terms waiting for your attestation.
          </li>
          <li>
            Disputes are decided by the escrow admin on the{" "}
            <Link href="/admin" className="text-sky-400 underline decoration-dotted">
              Disputes
            </Link>{" "}
            page.
          </li>
        </ul>
      </section>
    </div>
  );
}
