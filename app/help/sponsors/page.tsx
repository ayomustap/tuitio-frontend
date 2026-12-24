import type { Metadata } from "next";
import Link from "next/link";
import { HelpScreenshot } from "@/components/HelpScreenshot";

export const metadata: Metadata = {
  title: "Sponsor guide — Tuitio",
  description:
    "How sponsors connect a wallet, create a grant, monitor progress, handle disputes, and release funds on Tuitio.",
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
      <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-emerald-500/15 text-xs font-semibold text-emerald-300">
        {number}
      </span>
      <div>
        <h3 className="font-medium text-neutral-100">{title}</h3>
        <div className="mt-1 space-y-2 text-sm text-neutral-400">{children}</div>
      </div>
    </li>
  );
}

export default function SponsorGuidePage() {
  return (
    <article className="space-y-10">
      <header className="space-y-3">
        <Link href="/help" className="text-xs text-sky-400 hover:underline">
          ← Help centre
        </Link>
        <h1 className="text-2xl font-semibold tracking-tight">Sponsor guide</h1>
        <p className="max-w-3xl text-sm text-neutral-400">
          Tuitio holds tuition money in a smart-contract escrow. You pay the
          full amount up front. The school receives one term at a time, only
          after it confirms that the student completed that term and your
          chance to object has passed.
        </p>
        <nav aria-label="On this page" className="flex flex-wrap gap-2 text-xs">
          {[
            ["#connect", "Connect a wallet"],
            ["#create", "Create a grant"],
            ["#monitor", "Monitor progress"],
            ["#disputes", "Handle disputes"],
            ["#release", "Release funds"],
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

      <section id="connect" className="scroll-mt-8 space-y-4">
        <h2 className="text-xl font-medium">1. Connect a wallet</h2>
        <p className="text-sm text-neutral-400">
          Tuitio uses Freighter, a browser wallet for Stellar. You need the
          extension installed and switched to <strong className="text-neutral-200">Stellar testnet</strong>.
        </p>
        <ol className="space-y-5">
          <Step number={1} title="Install Freighter">
            <p>
              Install the Freighter extension from{" "}
              <a
                href="https://freighter.app"
                target="_blank"
                rel="noreferrer"
                className="text-sky-400 underline decoration-dotted"
              >
                freighter.app
              </a>
              , then create or import a wallet.
            </p>
          </Step>
          <Step number={2} title="Switch to testnet and fund the wallet">
            <p>
              Open Freighter, choose <strong className="text-neutral-200">Stellar Testnet</strong>, and make sure the
              wallet holds the tuition token shown in the app (XLM on the demo).
            </p>
          </Step>
          <Step number={3} title="Connect on Tuitio">
            <p>
              Click <strong className="text-neutral-200">Connect Freighter</strong> in the top-right
              corner. Approve the request in Freighter. Your shortened address
              appears next to the button when connected.
            </p>
          </Step>
        </ol>
        <HelpScreenshot
          src="/help/sponsor-wallet.svg"
          alt="Screenshot of the Tuitio header with the Connect Freighter button highlighted and a Freighter confirmation dialog."
          caption="Figure 1: Connect the sponsor wallet from the top-right button."
          width={1000}
          height={560}
        />
      </section>

      <section id="create" className="scroll-mt-8 space-y-4">
        <h2 className="text-xl font-medium">2. Create a grant</h2>
        <p className="text-sm text-neutral-400">
          A grant commits a fixed amount per term for a set number of terms.
          The whole commitment moves into escrow when you submit.
        </p>
        <ol className="space-y-5">
          <Step number={1} title="Open Fund a grant">
            <p>
              Go to{" "}
              <Link href="/sponsor" className="text-sky-400 underline decoration-dotted">
                Fund a grant
              </Link>
              . You must be connected first.
            </p>
          </Step>
          <Step number={2} title="Choose a verified institution">
            <p>
              Pick the school from the list. Only institutions marked{" "}
              <strong className="text-emerald-300">verified</strong> appear, because only they can
              receive tuition.
            </p>
          </Step>
          <Step number={3} title="Name the student and set the terms">
            <p>
              Enter the student&apos;s Stellar address. Enter the amount per term
              and the number of terms (1 to 12). The form shows the total
              commitment before you sign.
            </p>
            <p>
              The student can never withdraw money. Tuition always pays the
              institution&apos;s registered payout address.
            </p>
          </Step>
          <Step number={4} title="Sign the transaction">
            <p>
              Click <strong className="text-neutral-200">Fund grant</strong>, then approve the
              transaction in Freighter. Tuitio shows the transaction hash and a
              link to the block explorer. Wait a few seconds for the indexer to
              show the new grant on the dashboard.
            </p>
          </Step>
        </ol>
        <HelpScreenshot
          src="/help/sponsor-create.svg"
          alt="Screenshot of the Fund a grant form with institution, student address, amount per term, number of terms, total commitment, and the Fund grant button."
          caption="Figure 2: The fund-a-grant form shows the full amount that enters escrow."
          width={1000}
          height={560}
        />
      </section>

      <section id="monitor" className="scroll-mt-8 space-y-4">
        <h2 className="text-xl font-medium">3. Monitor progress</h2>
        <ul className="list-disc space-y-2 pl-5 text-sm text-neutral-400">
          <li>
            <Link href="/" className="text-sky-400 underline decoration-dotted">
              Dashboard
            </Link>{" "}
            shows protocol stats, all grants, and the live activity feed.
          </li>
          <li>
            <Link href="/portfolio" className="text-sky-400 underline decoration-dotted">
              My grants
            </Link>{" "}
            shows only your portfolio: total committed, money still in escrow,
            and open claims.
          </li>
          <li>
            Open any grant to see its timeline. Each term moves through{" "}
            <strong className="text-neutral-200">pending → attested → released</strong>, or
            <strong className="text-neutral-200"> disputed → refunded</strong>.
          </li>
        </ul>
        <p className="text-sm text-neutral-400">
          When the school attests a term, a countdown starts on the grant card
          and on the grant page. This is the dispute window. It is your only
          chance to object before the money moves.
        </p>
        <HelpScreenshot
          src="/help/sponsor-monitor.svg"
          alt="Screenshot of My grants showing the portfolio totals and a grant card with an amber dispute-window countdown and a Dispute this term button."
          caption="Figure 3: Watch the amber countdown on each attested term."
          width={1000}
          height={560}
        />
      </section>

      <section id="disputes" className="scroll-mt-8 space-y-4">
        <h2 className="text-xl font-medium">4. Handle disputes</h2>
        <p className="text-sm text-neutral-400">
          Dispute a term only if the student did not complete it or the
          attestation is wrong.
        </p>
        <ol className="space-y-5">
          <Step number={1} title="Check the attestation">
            <p>
              Open the grant and check which term was attested. The timeline
              shows the attestation time and when the dispute window closes.
            </p>
          </Step>
          <Step number={2} title="Dispute before the countdown ends">
            <p>
              While the window is open, click{" "}
              <strong className="text-red-300">Dispute this term</strong> and sign in Freighter.
              The term status becomes <strong className="text-neutral-200">disputed</strong> and the
              funds freeze. The dispute button disappears once the window
              closes.
            </p>
          </Step>
          <Step number={3} title="Wait for the escrow admin">
            <p>
              An admin who is separate from the registry reviews the dispute on
              the{" "}
              <Link href="/admin" className="text-sky-400 underline decoration-dotted">
                Disputes
              </Link>{" "}
              page. They either pay the institution or refund you. The decision
              is final for that term, and the grant continues with the next
              term if it is still active.
            </p>
          </Step>
        </ol>
        <HelpScreenshot
          src="/help/sponsor-monitor.svg"
          alt="Screenshot of the grant actions area with the red Dispute this term button."
          caption="Figure 4: Dispute from the grant page while the window is still open."
          width={1000}
          height={560}
        />
      </section>

      <section id="release" className="scroll-mt-8 space-y-4">
        <h2 className="text-xl font-medium">5. Release funds</h2>
        <p className="text-sm text-neutral-400">
          Releasing a term pays the institution the per-term amount. Release is
          permissionless: after the dispute window closes, anyone can submit
          it, including the sponsor, the institution, or a dashboard operator.
        </p>
        <ul className="list-disc space-y-2 pl-5 text-sm text-neutral-400">
          <li>
            On the grant page, click{" "}
            <strong className="text-sky-300">Release term N</strong> once the window shows
            &ldquo;closed — releasable&rdquo;.
          </li>
          <li>
            On the{" "}
            <Link href="/" className="text-sky-400 underline decoration-dotted">
              Dashboard
            </Link>
            , the settlement queue lists every due term. Click{" "}
            <strong className="text-sky-300">Release all due</strong> to settle them in batches.
          </li>
          <li>
            If no one releases a due term, it stays in escrow for the school.
            It is never lost.
          </li>
        </ul>
        <HelpScreenshot
          src="/help/sponsor-release.svg"
          alt="Screenshot of the dashboard settlement queue with the Release all due button and a term timeline showing a released term."
          caption="Figure 5: Release all due terms from the dashboard, or one term from its grant page."
          width={1000}
          height={560}
        />
      </section>

      <section className="rounded-lg border border-neutral-800 bg-neutral-900/50 p-5 text-sm text-neutral-400">
        <h2 className="text-base font-medium text-neutral-100">Cancel a grant</h2>
        <p className="mt-2">
          If the student drops out before the next term is attested, open the
          grant and click <strong className="text-neutral-200">Cancel and refund</strong>. The
          unspent terms return to your wallet. You can cancel only while the
          current term is still pending.
        </p>
      </section>

      <footer className="text-xs text-neutral-500">
        Need the other side? Read the{" "}
        <Link href="/help/institutions" className="text-sky-400 hover:underline">
          institution guide
        </Link>
        .
      </footer>
    </article>
  );
}
