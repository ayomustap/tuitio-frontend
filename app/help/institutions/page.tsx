import type { Metadata } from "next";
import Link from "next/link";
import { HelpScreenshot } from "@/components/HelpScreenshot";

export const metadata: Metadata = {
  title: "Institution guide — Tuitio",
  description:
    "How institutions register, get verified, attest milestones, manage payout addresses, and handle disputes on Tuitio. Includes an escrow glossary.",
};

function Step({
  number,
  title,
  children,
}: {
  number: number;
  title: string;
  children: React.ReactNode;
}) {
  return (
    <li className="flex gap-4">
      <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-sky-500/15 text-xs font-semibold text-sky-300">
        {number}
      </span>
      <div>
        <h3 className="font-medium text-neutral-100">{title}</h3>
        <div className="mt-1 space-y-2 text-sm text-neutral-400">{children}</div>
      </div>
    </li>
  );
}

const glossary = [
  {
    term: "Escrow",
    definition:
      "A safe holding account run by a smart contract. Tuition stays there until the rules say who should receive it.",
  },
  {
    term: "Grant",
    definition:
      "One sponsor's promise to pay tuition for one student at one institution. It sets the amount per term and the number of terms.",
  },
  {
    term: "Term",
    definition:
      "One payment period inside a grant, such as one semester. A grant with three terms pays out in three separate steps.",
  },
  {
    term: "Sponsor",
    definition: "The person or organisation that funded the grant and put money into escrow.",
  },
  {
    term: "Beneficiary (student)",
    definition:
      "The student named in the grant. The student receives the education, but cannot withdraw the money.",
  },
  {
    term: "Institution",
    definition:
      "The school registered with Tuitio. It attests terms and receives tuition at its registered payout address.",
  },
  {
    term: "Registry",
    definition:
      "The on-chain list of institutions. Registration is open to anyone, but an admin must verify an institution before sponsors can name it.",
  },
  {
    term: "Attestation",
    definition:
      "The institution's signed statement that a student completed a term. It starts the dispute window.",
  },
  {
    term: "Dispute window",
    definition:
      "A fixed period after an attestation when the sponsor can object. When it closes without objection, the term can be released.",
  },
  {
    term: "Dispute",
    definition:
      "An objection to a term. It freezes that term's money until the escrow admin decides.",
  },
  {
    term: "Release",
    definition:
      "Paying an attested term from escrow to the institution's payout address. Anyone can trigger it after the dispute window closes.",
  },
  {
    term: "Refund",
    definition:
      "Returning a term's money to the sponsor. This happens on a cancelled grant or when a dispute is resolved in the sponsor's favour.",
  },
  {
    term: "Payout address",
    definition:
      "The Stellar wallet address where the institution receives tuition. It is stored in the registry.",
  },
  {
    term: "Sweep",
    definition:
      "A batch action that releases several due terms in one transaction. It is a convenience, not a new rule.",
  },
];

export default function InstitutionGuidePage() {
  return (
    <article className="space-y-10">
      <header className="space-y-3">
        <Link href="/help" className="text-xs text-sky-400 hover:underline">
          ← Help centre
        </Link>
        <h1 className="text-2xl font-semibold tracking-tight">Institution guide</h1>
        <p className="max-w-3xl text-sm text-neutral-400">
          This guide explains how a school joins Tuitio, gets verified, and
          receives tuition for students funded by sponsors. You do not need to
          understand blockchain code to use the dashboard. A short glossary is
          at the end.
        </p>
        <nav aria-label="On this page" className="flex flex-wrap gap-2 text-xs">
          {[
            ["#register", "Registration"],
            ["#verify", "Verification"],
            ["#attest", "Attest milestones"],
            ["#payout", "Payout address"],
            ["#disputes", "Disputes"],
            ["#glossary", "Glossary"],
          ].map(([href, label]) => (
            <a
              key={href}
              href={href}
              className="rounded-full border border-neutral-700 px-3 py-1 text-neutral-300 hover:border-neutral-500"
            >
              {label}
            </a>
          ))}
        </nav>
      </header>

      <section id="register" className="scroll-mt-8 space-y-4">
        <h2 className="text-xl font-medium">1. Registration</h2>
        <p className="text-sm text-neutral-400">
          Your institution is identified by a Stellar wallet address. You will
          use this wallet to sign attestations and to receive tuition. Keep its
          secret keys safe and never share them with anyone.
        </p>
        <ol className="space-y-5">
          <Step number={1} title="Install Freighter and switch to testnet">
            <p>
              Install the Freighter wallet extension from{" "}
              <a
                href="https://freighter.app"
                target="_blank"
                rel="noreferrer"
                className="text-sky-400 underline decoration-dotted"
              >
                freighter.app
              </a>{" "}
              and select <strong className="text-neutral-200">Stellar Testnet</strong>. Create a
              wallet for your institution.
            </p>
          </Step>
          <Step number={2} title="Register the institution">
            <p>
              Registration is permissionless: no one needs to approve you to
              create an entry. You provide four details: the wallet address,
              the payout address that will receive tuition, the institution
              name, and the country code.
            </p>
            <p>
              Registration is a transaction to the registry contract. Ask the
              Tuitio maintainers for help if you do not have a tool for this
              step yet.
            </p>
          </Step>
          <Step number={3} title="Check the dashboard">
            <p>
              Connect the registered wallet on{" "}
              <Link href="/institution" className="text-sky-400 underline decoration-dotted">
                Institution dashboard
              </Link>
              . If the wallet is registered, you see your institution name, its
              status, and your payout address. If not, the page says plainly
              that the wallet is not registered.
            </p>
            <p>
              You can also see every registered school on the{" "}
              <Link href="/institutions" className="text-sky-400 underline decoration-dotted">
                Institutions
              </Link>{" "}
              page.
            </p>
          </Step>
        </ol>
        <HelpScreenshot
          src="/help/institution-register.svg"
          alt="Screenshot of the Institution dashboard showing the institution name with a verified badge, the payout address, and three summary cards."
          caption="Figure 1: The institution dashboard after connecting a registered wallet."
          width={1000}
          height={560}
        />
      </section>

      <section id="verify" className="scroll-mt-8 space-y-4">
        <h2 className="text-xl font-medium">2. Verification process</h2>
        <p className="text-sm text-neutral-400">
          A new registration starts as <strong className="text-amber-300">pending</strong>.
          Sponsors can only name <strong className="text-emerald-300">verified</strong> institutions in
          new grants, so verification is the step that lets you receive
          funding.
        </p>
        <ol className="space-y-5">
          <Step number={1} title="Submit your institution details">
            <p>
              Confirm that the name, country, and payout address in your
              registration are correct. The registry admin uses these details
              to check who you are.
            </p>
          </Step>
          <Step number={2} title="Wait for the registry admin">
            <p>
              The registry admin reviews your entry and marks it verified.
              Verification is a separate role from dispute resolution, so the
              same person does not admit a school and also settle claims
              against it.
            </p>
          </Step>
          <Step number={3} title="Check your status">
            <p>
              The dashboard badge shows <strong className="text-neutral-200">pending</strong>,{" "}
              <strong className="text-emerald-300">verified</strong>, or{" "}
              <strong className="text-red-300">suspended</strong>. Only verified institutions can be
              named in grants, and only a verified institution can attest.
            </p>
          </Step>
        </ol>
      </section>

      <section id="attest" className="scroll-mt-8 space-y-4">
        <h2 className="text-xl font-medium">3. Attesting milestones</h2>
        <p className="text-sm text-neutral-400">
          An attestation tells the contract that a student finished a term.
          Attest only after the student has completed the term. A false
          attestation can be disputed and may cost you the payment.
        </p>
        <ol className="space-y-5">
          <Step number={1} title="Wait for the term to be ready">
            <p>
              When a sponsor funds a grant for your students, the dashboard
              lists it under <strong className="text-neutral-200">Awaiting your attestation</strong>{" "}
              as soon as the current term is pending. You can attest only the
              current term, in order.
            </p>
          </Step>
          <Step number={2} title="Confirm the student completed the term">
            <p>
              Check your own records. The student&apos;s address is shown on the
              grant page if you need to match it.
            </p>
          </Step>
          <Step number={3} title="Click Attest term and sign">
            <p>
              On the dashboard, click{" "}
              <strong className="text-emerald-300">Attest term</strong> on the matching card, or
              open the grant and use the same button on the grant page. Approve
              the transaction in Freighter. Wait for the confirmation and the
              block explorer link.
            </p>
          </Step>
          <Step number={4} title="Respect the dispute window">
            <p>
              After attestation, the term is attested but the money has not
              moved yet. The sponsor has a limited window to dispute. If no one
              disputes before the countdown ends, the term becomes releasable.
              The sponsor, you, or anyone else can then release it.
            </p>
          </Step>
        </ol>
        <HelpScreenshot
          src="/help/institution-attest.svg"
          alt="Screenshot of the Awaiting your attestation section with an Attest term button and a grant card showing the dispute-window countdown."
          caption="Figure 2: One-click attestation from the dashboard. The countdown starts after you sign."
          width={1000}
          height={560}
        />
      </section>

      <section id="payout" className="scroll-mt-8 space-y-4">
        <h2 className="text-xl font-medium">4. Managing payout addresses</h2>
        <p className="text-sm text-neutral-400">
          Tuition is paid to the payout address stored in your registry entry,
          not to the student and not automatically to the wallet that attests.
          The two are usually the same wallet, but they do not have to be.
        </p>
        <ol className="space-y-5">
          <Step number={1} title="Find your payout address">
            <p>
              Connect your registered wallet on the{" "}
              <Link href="/institution" className="text-sky-400 underline decoration-dotted">
                Institution dashboard
              </Link>
              . Your payout address appears under your institution name with a
              copy button. You can also see it on the{" "}
              <Link href="/institutions" className="text-sky-400 underline decoration-dotted">
                Institutions
              </Link>{" "}
              page.
            </p>
          </Step>
          <Step number={2} title="Check it before you attest">
            <p>
              Every time you attest, confirm that the payout address shown is
              still your school&apos;s wallet. A wrong payout address sends tuition
              to the wrong place.
            </p>
          </Step>
          <Step number={3} title="Rotate the address when it changes">
            <p>
              If your school moves to a new wallet, update the payout address
              through the registry. Ask the registry admin to apply the change.
              The activity feed shows a &ldquo;Payout address rotated&rdquo;
              event once it is indexed. Never send secret keys by email or chat.
            </p>
          </Step>
        </ol>
        <HelpScreenshot
          src="/help/institution-payout.svg"
          alt="Screenshot of the institution payout address card with a copy button and the dispute information panel."
          caption="Figure 3: Copy and check the payout address on your dashboard."
          width={1000}
          height={560}
        />
      </section>

      <section id="disputes" className="scroll-mt-8 space-y-4">
        <h2 className="text-xl font-medium">5. Handling disputes</h2>
        <p className="text-sm text-neutral-400">
          A sponsor can dispute an attested term during the dispute window. The
          money for that term is frozen until the escrow admin decides.
        </p>
        <ul className="list-disc space-y-2 pl-5 text-sm text-neutral-400">
          <li>
            You cannot un-attest or cancel a term from the dashboard. Only the
            escrow admin can resolve a dispute.
          </li>
          <li>
            The admin either <strong className="text-neutral-200">pays the institution</strong> (the
            term is released) or <strong className="text-neutral-200">refunds the sponsor</strong> (the
            term is refunded). The decision is final for that term.
          </li>
          <li>
            If the grant is still active, it continues with the next term.
            Follow the status on the grant page or the dashboard.
          </li>
          <li>
            Keep proof that the student completed the term, such as attendance
            or results records, so you can respond quickly if a sponsor
            disputes.
          </li>
        </ul>
      </section>

      <section id="glossary" className="scroll-mt-8 space-y-4">
        <h2 className="text-xl font-medium">Glossary of escrow terms</h2>
        <dl className="grid gap-3 sm:grid-cols-2">
          {glossary.map((item) => (
            <div
              key={item.term}
              className="rounded-lg border border-neutral-800 bg-neutral-900/50 p-4"
            >
              <dt className="text-sm font-medium text-neutral-100">{item.term}</dt>
              <dd className="mt-1 text-xs text-neutral-400">{item.definition}</dd>
            </div>
          ))}
        </dl>
      </section>

      <footer className="text-xs text-neutral-500">
        Need the other side? Read the{" "}
        <Link href="/help/sponsors" className="text-sky-400 hover:underline">
          sponsor guide
        </Link>
        .
      </footer>
    </article>
  );
}
