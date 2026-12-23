// Builds the Content-Security-Policy header. Kept as a pure function so the
// policy can be unit-tested and is the single source of truth for next.config.

const DEFAULT_RPC_URL = "https://soroban-testnet.stellar.org";

function originOf(url: string | undefined): string | null {
  if (!url) return null;
  try {
    const parsed = new URL(url);
    if (parsed.protocol !== "https:" && parsed.protocol !== "http:") return null;
    return parsed.origin;
  } catch {
    return null;
  }
}

export interface CspOptions {
  /// Development needs 'unsafe-eval' for React's enhanced error stacks.
  isDev?: boolean;
  /// Soroban RPC origin the browser may call directly (token metadata reads).
  rpcUrl?: string;
}

export function buildCspHeader(options: CspOptions = {}): string {
  const isDev = options.isDev ?? process.env.NODE_ENV === "development";
  const rpcUrl = options.rpcUrl ?? process.env.NEXT_PUBLIC_RPC_URL;

  // The browser only talks to this origin: REST and SSE reads go through the
  // same-origin proxy. Token metadata discovery is the one direct RPC read.
  const connectSources = ["'self'"];
  for (const url of [rpcUrl, DEFAULT_RPC_URL]) {
    const origin = originOf(url);
    if (origin && !connectSources.includes(origin)) connectSources.push(origin);
  }

  // Next.js App Router hydrates through inline bootstrap scripts and renders
  // inline style attributes (e.g. the token logo colour), so those two inline
  // allowances are required without a nonce. No remote scripts, styles, fonts
  // or frames are allowed.
  const directives = [
    "default-src 'self'",
    `script-src 'self' 'unsafe-inline'${isDev ? " 'unsafe-eval'" : ""}`,
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob:",
    "font-src 'self'",
    `connect-src ${connectSources.join(" ")}`,
    "media-src 'none'",
    "object-src 'none'",
    "frame-src 'none'",
    "worker-src 'self'",
    "manifest-src 'self'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
  ];
  if (!isDev) directives.push("upgrade-insecure-requests");

  return directives.join("; ");
}
