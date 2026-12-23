// Pure validation for every form-backed action in the UI. Kept free of React
// and network code so the edge cases (zero/negative amounts, i128 bounds, long
// or control-character text) can be tested directly and reused by components.

/// Maximum value of a signed 128-bit Soroban integer (i128).
export const MAX_I128 = (BigInt(1) << BigInt(127)) - BigInt(1);

/// Matches the UI's term-count control (min=1, max=12).
export const MAX_TERMS_TOTAL = 12;

/// Reasonable display limits for free-text registry fields.
export const MAX_INSTITUTION_NAME_LENGTH = 100;
export const MAX_COUNTRY_LENGTH = 56;

/// Stellar ed25519 public keys (accounts and contract-derived addresses in the
/// UI) are `G` followed by 55 base32 characters.
const STELLAR_ADDRESS_RE = /^G[A-Z2-7]{55}$/;
// eslint-disable-next-line no-control-regex
const CONTROL_CHARS_RE = /[\u0000-\u001F\u007F]/;

export type FieldErrors = Record<string, string>;

export function isValidStellarAddress(value: string): boolean {
  return STELLAR_ADDRESS_RE.test(value);
}

function hasControlChars(value: string): boolean {
  return CONTROL_CHARS_RE.test(value);
}

/**
 * Converts a decimal token string to its smallest unit exactly, without going
 * through a JavaScript float. Returns null for negative, non-numeric, empty or
 * over-precise inputs.
 */
export function parseDecimalToSmallest(
  raw: string,
  decimals: number,
): bigint | null {
  if (!Number.isInteger(decimals) || decimals < 0) return null;
  const trimmed = raw.trim();
  if (!/^\d+(?:\.\d+)?$/.test(trimmed)) return null;

  const [whole, rawFraction = ""] = trimmed.split(".");
  // Trailing zeros beyond the token precision do not change the value.
  const fraction = rawFraction.replace(/0+$/, "");
  if (fraction.length > decimals) return null;

  const padded = fraction.padEnd(decimals, "0");
  const digits = `${whole}${padded}`.replace(/^0+(?=\d)/, "") || "0";
  return BigInt(digits);
}

export interface GrantFormInput {
  institution: string;
  beneficiary: string;
  termAmount: string;
  termsTotal: string;
  decimals: number;
}

export interface GrantValidation {
  valid: boolean;
  errors: FieldErrors;
  termAmountSmallest: bigint;
  termsTotal: number;
}

/**
 * Validates the sponsor's "fund a grant" form: a verified institution, a valid
 * student address, a positive per-term amount within i128 bounds, and an
 * integer term count of 1..12. The full commitment (amount x terms) must also
 * fit in an i128.
 */
export function validateGrantForm(input: GrantFormInput): GrantValidation {
  const errors: FieldErrors = {};

  const institution = input.institution.trim();
  if (!institution) {
    errors.institution = "Select a verified institution.";
  } else if (!isValidStellarAddress(institution)) {
    errors.institution = "Institution address is not a valid Stellar address.";
  }

  const beneficiary = input.beneficiary.trim();
  if (!beneficiary) {
    errors.beneficiary = "Enter the student's Stellar address.";
  } else if (!isValidStellarAddress(beneficiary)) {
    errors.beneficiary = "Student address is not a valid Stellar address.";
  }

  const amountRaw = input.termAmount.trim();
  let termAmountSmallest = BigInt(0);
  if (!amountRaw) {
    errors.termAmount = "Enter an amount per term.";
  } else if (amountRaw.startsWith("-")) {
    errors.termAmount = "Amount must be greater than zero.";
  } else {
    const parsed = parseDecimalToSmallest(amountRaw, input.decimals);
    if (parsed === null) {
      errors.termAmount = /^\d+(?:\.\d+)?$/.test(amountRaw)
        ? "Amount has too many decimal places."
        : "Enter a valid amount.";
    } else if (parsed <= BigInt(0)) {
      errors.termAmount = "Amount must be greater than zero.";
    } else if (parsed > MAX_I128) {
      errors.termAmount = "Amount exceeds the maximum supported value.";
    } else {
      termAmountSmallest = parsed;
    }
  }

  const termsRaw = input.termsTotal.trim();
  let termsTotal = 0;
  if (!termsRaw) {
    errors.termsTotal = "Enter the number of terms.";
  } else if (termsRaw.startsWith("-")) {
    errors.termsTotal = "Number of terms must be at least 1.";
  } else if (!/^\d+$/.test(termsRaw)) {
    errors.termsTotal = "Number of terms must be a whole number.";
  } else {
    const parsed = Number(termsRaw);
    if (!Number.isSafeInteger(parsed)) {
      errors.termsTotal = "Number of terms cannot exceed 12.";
    } else if (parsed < 1) {
      errors.termsTotal = "Number of terms must be at least 1.";
    } else if (parsed > MAX_TERMS_TOTAL) {
      errors.termsTotal = `Number of terms cannot exceed ${MAX_TERMS_TOTAL}.`;
    } else {
      termsTotal = parsed;
    }
  }

  if (!errors.termAmount && !errors.termsTotal) {
    if (termAmountSmallest * BigInt(termsTotal) > MAX_I128) {
      errors.termAmount = "Total commitment exceeds the maximum supported value.";
    }
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
    termAmountSmallest,
    termsTotal,
  };
}

export interface InstitutionFormInput {
  payout: string;
  name: string;
  country: string;
}

export interface InstitutionValidation {
  valid: boolean;
  errors: FieldErrors;
  payout: string;
  name: string;
  country: string;
}

/**
 * Validates the registry registration fields: a valid payout address, a
 * non-empty bounded name and country, and no control characters. Printable
 * special characters (apostrophes, accents, punctuation) are allowed and must
 * be escaped at render time, not rejected here.
 */
export function validateInstitutionRegistration(
  input: InstitutionFormInput,
): InstitutionValidation {
  const errors: FieldErrors = {};

  const payout = input.payout.trim();
  if (!payout) {
    errors.payout = "Enter the payout address.";
  } else if (!isValidStellarAddress(payout)) {
    errors.payout = "Payout address is not a valid Stellar address.";
  }

  const name = input.name.trim();
  if (!name) {
    errors.name = "Enter the institution name.";
  } else if (name.length > MAX_INSTITUTION_NAME_LENGTH) {
    errors.name = `Institution name must be ${MAX_INSTITUTION_NAME_LENGTH} characters or fewer.`;
  } else if (hasControlChars(name)) {
    errors.name = "Institution name contains invalid characters.";
  }

  const country = input.country.trim();
  if (!country) {
    errors.country = "Enter the country.";
  } else if (country.length > MAX_COUNTRY_LENGTH) {
    errors.country = `Country must be ${MAX_COUNTRY_LENGTH} characters or fewer.`;
  } else if (hasControlChars(country)) {
    errors.country = "Country contains invalid characters.";
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
    payout,
    name,
    country,
  };
}

export interface AdminActionInput {
  grantId: number | string;
  termIndex: number | string;
  release: boolean;
}

export interface AdminValidation {
  valid: boolean;
  errors: FieldErrors;
  grantId: number;
  termIndex: number;
  release: boolean;
}

function parseNonNegativeInt(value: number | string): number | null {
  if (typeof value === "number") {
    return Number.isSafeInteger(value) && value >= 0 ? value : null;
  }
  const trimmed = value.trim();
  if (!/^\d+$/.test(trimmed)) return null;
  const parsed = Number(trimmed);
  return Number.isSafeInteger(parsed) && parsed >= 0 ? parsed : null;
}

/**
 * Validates the admin dispute-resolution action: non-negative safe grant and
 * term identifiers, and an explicit boolean decision (true pays the
 * institution, false refunds the sponsor).
 */
export function validateAdminAction(input: AdminActionInput): AdminValidation {
  const errors: FieldErrors = {};

  const grantId = parseNonNegativeInt(input.grantId);
  if (grantId === null) {
    errors.grantId = "Grant id must be a non-negative whole number.";
  }

  const termIndex = parseNonNegativeInt(input.termIndex);
  if (termIndex === null) {
    errors.termIndex = "Term index must be a non-negative whole number.";
  }

  if (typeof input.release !== "boolean") {
    errors.release = "Choose whether to pay the institution or refund the sponsor.";
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
    grantId: grantId ?? 0,
    termIndex: termIndex ?? 0,
    release: typeof input.release === "boolean" ? input.release : false,
  };
}
