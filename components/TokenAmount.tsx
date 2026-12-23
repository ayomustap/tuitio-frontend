// Shared token rendering (#44): a small token logo and the resolved symbol
// accompany every amount, so the dashboard, portfolio and grant pages show the
// same symbol, decimals and badge for a given token contract.

import { formatTokenAmount, type TokenMetadata } from "@/lib/token";

const KNOWN_COLORS: Record<string, string> = {
  XLM: "#3b82f6",
  USDC: "#2563eb",
  EURC: "#6366f1",
};

function colorForSymbol(symbol: string): string {
  const key = symbol.trim().toUpperCase() || "?";
  if (KNOWN_COLORS[key]) return KNOWN_COLORS[key];
  let hash = 0;
  for (let i = 0; i < key.length; i++) {
    hash = (hash * 31 + key.charCodeAt(i)) >>> 0;
  }
  return `hsl(${hash % 360} 65% 55%)`;
}

/**
 * Small coloured token badge showing the ticker's first letter.
 *
 * @param props.symbol - Token ticker.
 * @param props.className - Size and utility classes. Defaults to `"h-3.5 w-3.5"`.
 * @remarks Decorative (`aria-hidden`); always pair with visible symbol text.
 */
export function TokenLogo({
  symbol,
  className = "h-3.5 w-3.5",
}: {
  symbol: string;
  className?: string;
}) {
  const letter = (symbol.trim()[0] ?? "?").toUpperCase();
  return (
    <span
      aria-hidden
      title={symbol}
      style={{ backgroundColor: colorForSymbol(symbol) }}
      className={`inline-flex shrink-0 items-center justify-center rounded-full text-[8px] font-bold leading-none text-white ${className}`}
    >
      {letter}
    </span>
  );
}

/**
 * Token logo plus monospace ticker.
 *
 * @param props.metadata - Token metadata supplying the symbol.
 */
export function TokenSymbol({
  metadata,
}: {
  metadata: Pick<TokenMetadata, "symbol">;
}) {
  return (
    <span className="inline-flex items-center gap-1 align-middle">
      <TokenLogo symbol={metadata.symbol} />
      <span className="font-mono">{metadata.symbol}</span>
    </span>
  );
}

/**
 * Formats a smallest-unit amount with the token's logo and symbol.
 *
 * @param props.amount - Smallest-unit integer amount.
 * @param props.metadata - Token symbol and decimals.
 * @param props.className - Optional extra classes.
 */
export function TokenAmount({
  amount,
  metadata,
  className,
}: {
  amount: number;
  metadata: Pick<TokenMetadata, "symbol" | "decimals">;
  className?: string;
}) {
  return (
    <span className={`inline-flex items-center gap-1 ${className ?? ""}`}>
      <TokenLogo symbol={metadata.symbol} />
      <span>{formatTokenAmount(amount, metadata)}</span>
    </span>
  );
}
