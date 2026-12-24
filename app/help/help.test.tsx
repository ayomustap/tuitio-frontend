import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import HelpPage from "./page";
import SponsorGuidePage from "./sponsors/page";
import InstitutionGuidePage from "./institutions/page";

describe("in-app help guides", () => {
  it("help index links both guides", () => {
    const html = renderToStaticMarkup(HelpPage());
    expect(html).toContain('href="/help/sponsors"');
    expect(html).toContain('href="/help/institutions"');
  });

  it("sponsor guide covers the full sponsor workflow and includes screenshots", () => {
    const html = renderToStaticMarkup(SponsorGuidePage());
    for (const topic of [
      "Connect a wallet",
      "Create a grant",
      "Monitor progress",
      "Handle disputes",
      "Release funds",
    ]) {
      expect(html).toContain(topic);
    }
    expect(html).toContain("/help/sponsor-wallet.svg");
    expect(html).toContain("/help/sponsor-create.svg");
    expect(html).toContain("/help/sponsor-monitor.svg");
    expect(html).toContain("/help/sponsor-release.svg");
  });

  it("institution guide covers the full institution workflow and the glossary", () => {
    const html = renderToStaticMarkup(InstitutionGuidePage());
    for (const topic of [
      "Registration",
      "Verification process",
      "Attesting milestones",
      "Managing payout addresses",
      "Handling disputes",
      "Glossary of escrow terms",
    ]) {
      expect(html).toContain(topic);
    }
    expect(html).toContain("/help/institution-register.svg");
    expect(html).toContain("/help/institution-attest.svg");
    expect(html).toContain("/help/institution-payout.svg");
    expect(html).toContain("Escrow");
    expect(html).toContain("Attestation");
    expect(html).toContain("Payout address");
  });
});
