// Error classification shared by the Sentry configs and error boundaries.
// Expected user-facing failures — wallet rejections, cancelled signatures,
// "Freighter not installed" — are not bugs and should not create Sentry noise
// or burn the project's event quota. Everything else is reported.

/** Patterns that identify an expected error rather than an application bug. */
const EXPECTED_ERROR_PATTERNS: RegExp[] = [
  /user (?:cancel(?:l)?ed|denied|declined|rejected)/i,
  /user rejected the request/i,
  /request (?:was )?(?:rejected|denied|cancel(?:l)?ed) by (?:the )?user/i,
  /freighter declined/i,
  /declined to sign/i,
  /signing (?:was )?cancel(?:l)?ed/i,
  /transaction (?:was )?(?:rejected|declined|cancel(?:l)?ed)/i,
  /wallet (?:rejected|declined|cancel(?:l)?ed)/i,
  /no address returned/i,
  /freighter (?:is )?not installed/i,
  /wallet (?:is )?not (?:installed|available|connected)/i,
];

/** Error codes used by browser wallets for a user rejection (EIP-1193 4001). */
const EXPECTED_ERROR_CODES = new Set<string | number>([
  4001,
  "4001",
  "ACTION_REJECTED",
  "USER_REJECTED",
  "USER_REJECTED_REQUEST",
]);

interface ErrorLike {
  name?: unknown;
  message?: unknown;
  code?: unknown;
  error?: unknown;
  cause?: unknown;
}

function collectErrorChain(error: unknown, seen: Set<unknown>): ErrorLike[] {
  const chain: ErrorLike[] = [];
  let current: unknown = error;
  for (let depth = 0; depth < 5 && current && !seen.has(current); depth++) {
    seen.add(current);
    if (typeof current === "string") {
      chain.push({ message: current });
      break;
    }
    if (typeof current !== "object") break;
    const like = current as ErrorLike;
    chain.push(like);
    current = like.error ?? like.cause;
  }
  return chain;
}

/** True when an error is an expected user action (e.g. a wallet rejection). */
export function isExpectedError(error: unknown): boolean {
  if (typeof error === "string") {
    return matchesExpectedPattern(error);
  }
  const chain = collectErrorChain(error, new Set());
  return chain.some((entry) => {
    if (entry.code !== undefined && EXPECTED_ERROR_CODES.has(entry.code as string | number)) {
      return true;
    }
    if (typeof entry.name === "string" && EXPECTED_ERROR_CODES.has(entry.name)) {
      return true;
    }
    return (
      (typeof entry.message === "string" && matchesExpectedPattern(entry.message)) ||
      (typeof entry.name === "string" && matchesExpectedPattern(entry.name))
    );
  });
}

function matchesExpectedPattern(text: string): boolean {
  return EXPECTED_ERROR_PATTERNS.some((pattern) => pattern.test(text));
}

/** Inverse of isExpectedError, used before reporting. */
export function shouldReportError(error: unknown): boolean {
  return !isExpectedError(error);
}

interface SentryExceptionValue {
  type?: string;
  value?: string;
  mechanism?: { handled?: boolean };
}

interface SentryEventLike {
  exception?: { values?: SentryExceptionValue[] };
  message?: string;
}

/**
 * Sentry `beforeSend` hook: drop events whose only exception is an expected
 * user-facing error such as a wallet rejection. Events with no exception
 * values (plain messages) are kept unless the message itself is expected.
 */
export function filterSentryEvent<T extends SentryEventLike>(event: T): T | null {
  const values = event.exception?.values;
  if (values && values.length > 0) {
    const everyExpected = values.every((value) =>
      isExpectedError({
        name: value.type,
        message: value.value,
      }),
    );
    if (everyExpected) return null;
    return event;
  }
  if (event.message && isExpectedError(event.message)) return null;
  return event;
}

/** Parse a Sentry sample rate in [0, 1], falling back when invalid. */
export function parseSampleRate(raw: string | undefined, fallback: number): number {
  const trimmed = raw?.trim();
  if (!trimmed) return fallback;
  const value = Number(trimmed);
  if (!Number.isFinite(value) || value < 0 || value > 1) return fallback;
  return value;
}
