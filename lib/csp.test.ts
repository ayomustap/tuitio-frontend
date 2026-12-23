import { describe, expect, it } from "vitest";
import { buildCspHeader } from "./csp";

function directive(header: string, name: string): string | undefined {
  return header
    .split(";")
    .map((part) => part.trim())
    .find((part) => part === name || part.startsWith(`${name} `));
}

describe("buildCspHeader", () => {
  it("locks down defaults and blocks active content in production", () => {
    const header = buildCspHeader({ isDev: false, rpcUrl: "https://rpc.example.test" });

    expect(directive(header, "default-src")).toBe("default-src 'self'");
    expect(directive(header, "object-src")).toBe("object-src 'none'");
    expect(directive(header, "frame-src")).toBe("frame-src 'none'");
    expect(directive(header, "frame-ancestors")).toBe("frame-ancestors 'none'");
    expect(directive(header, "base-uri")).toBe("base-uri 'self'");
    expect(directive(header, "form-action")).toBe("form-action 'self'");
    expect(directive(header, "script-src")).toBe("script-src 'self' 'unsafe-inline'");
    expect(header).not.toContain("'unsafe-eval'");
    expect(directive(header, "upgrade-insecure-requests")).toBe(
      "upgrade-insecure-requests",
    );
  });

  it("allows unsafe-eval only in development", () => {
    const header = buildCspHeader({ isDev: true, rpcUrl: "https://rpc.example.test" });

    expect(directive(header, "script-src")).toBe(
      "script-src 'self' 'unsafe-inline' 'unsafe-eval'",
    );
    expect(header).not.toContain("upgrade-insecure-requests");
  });

  it("whitelists the configured RPC origin for browser connect-src", () => {
    const header = buildCspHeader({
      isDev: false,
      rpcUrl: "https://soroban-testnet.stellar.org/some/path",
    });

    expect(directive(header, "connect-src")).toBe(
      "connect-src 'self' https://soroban-testnet.stellar.org",
    );
  });

  it("includes a custom RPC origin without duplicates", () => {
    const header = buildCspHeader({
      isDev: false,
      rpcUrl: "https://rpc.tuitio.example/v1",
    });

    const connect = directive(header, "connect-src");
    expect(connect).toContain("'self'");
    expect(connect).toContain("https://rpc.tuitio.example");
    expect(connect).toContain("https://soroban-testnet.stellar.org");
  });

  it("ignores an invalid or non-http RPC URL", () => {
    expect(directive(buildCspHeader({ isDev: false, rpcUrl: "not a url" }), "connect-src")).toBe(
      "connect-src 'self' https://soroban-testnet.stellar.org",
    );
    expect(
      directive(buildCspHeader({ isDev: false, rpcUrl: "javascript:alert(1)" }), "connect-src"),
    ).toBe("connect-src 'self' https://soroban-testnet.stellar.org");
  });

  it("allows only local images, fonts and styles", () => {
    const header = buildCspHeader({ isDev: false, rpcUrl: "https://rpc.example.test" });

    expect(directive(header, "img-src")).toBe("img-src 'self' data: blob:");
    expect(directive(header, "font-src")).toBe("font-src 'self'");
    expect(directive(header, "style-src")).toBe("style-src 'self' 'unsafe-inline'");
  });
});
