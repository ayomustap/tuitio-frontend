import { describe, expect, it } from "vitest";
import {
  MAX_COUNTRY_LENGTH,
  MAX_I128,
  MAX_INSTITUTION_NAME_LENGTH,
  MAX_TERMS_TOTAL,
  parseDecimalToSmallest,
  validateAdminAction,
  validateGrantForm,
  validateInstitutionRegistration,
} from "./validation";

const addr = (prefix: string) => prefix + "A".repeat(56 - prefix.length);
const STUDENT = addr("GSTUDENT");
const SCHOOL = addr("GSCHOOL");
const PAYOUT = addr("GPAYOUT");

const grant = (over: Partial<Parameters<typeof validateGrantForm>[0]> = {}) => ({
  institution: SCHOOL,
  beneficiary: STUDENT,
  termAmount: "50",
  termsTotal: "3",
  decimals: 7,
  ...over,
});

describe("parseDecimalToSmallest", () => {
  it("converts decimal strings exactly without floating point rounding", () => {
    expect(parseDecimalToSmallest("50", 7)).toBe(BigInt(500_000_000));
    expect(parseDecimalToSmallest("1.25", 6)).toBe(BigInt(1_250_000));
    expect(parseDecimalToSmallest("0.0000001", 7)).toBe(BigInt(1));
    expect(parseDecimalToSmallest(" 12.500 ", 2)).toBe(BigInt(1_250));
  });

  it("handles values far above Number.MAX_SAFE_INTEGER exactly", () => {
    expect(parseDecimalToSmallest("170141183460469231731687303715884105727", 0)).toBe(
      MAX_I128,
    );
    expect(
      parseDecimalToSmallest("9007199254740993.1234567", 7),
    ).toBe(BigInt("90071992547409931234567"));
  });

  it("rejects negatives, exponents, empty input and excess precision", () => {
    expect(parseDecimalToSmallest("-1", 7)).toBeNull();
    expect(parseDecimalToSmallest("1e3", 7)).toBeNull();
    expect(parseDecimalToSmallest("", 7)).toBeNull();
    expect(parseDecimalToSmallest("1,000", 7)).toBeNull();
    expect(parseDecimalToSmallest("1.12345678", 7)).toBeNull();
    expect(parseDecimalToSmallest("1", -1)).toBeNull();
    expect(parseDecimalToSmallest("1", 1.5)).toBeNull();
  });
});

describe("validateGrantForm", () => {
  it("accepts a valid grant and returns parsed contract values", () => {
    const result = validateGrantForm(grant());

    expect(result.valid).toBe(true);
    expect(result.errors).toEqual({});
    expect(result.termAmountSmallest).toBe(BigInt(500_000_000));
    expect(result.termsTotal).toBe(3);
  });

  it("rejects a zero amount", () => {
    const result = validateGrantForm(grant({ termAmount: "0" }));
    expect(result.valid).toBe(false);
    expect(result.errors.termAmount).toMatch(/greater than zero/i);
  });

  it("rejects a zero amount written with decimals", () => {
    const result = validateGrantForm(grant({ termAmount: "0.0000000" }));
    expect(result.valid).toBe(false);
    expect(result.errors.termAmount).toMatch(/greater than zero/i);
  });

  it("rejects negative, non-numeric and malformed amounts", () => {
    for (const bad of ["-1", "-0.5", "abc", "10,000", "1e3", "Infinity", "NaN", ".5"]) {
      const result = validateGrantForm(grant({ termAmount: bad }));
      expect(result.valid, bad).toBe(false);
      expect(result.errors.termAmount, bad).toBeTruthy();
    }
  });

  it("rejects an amount with more decimal places than the token supports", () => {
    const result = validateGrantForm(grant({ termAmount: "1.12345678", decimals: 7 }));
    expect(result.valid).toBe(false);
    expect(result.errors.termAmount).toMatch(/decimal places/i);
  });

  it("accepts an amount with exactly the token's decimal precision", () => {
    const result = validateGrantForm(grant({ termAmount: "0.0000001", decimals: 7 }));
    expect(result.valid).toBe(true);
    expect(result.termAmountSmallest).toBe(BigInt(1));
  });

  it("accepts the exact i128 maximum and rejects one unit above it", () => {
    const max = MAX_I128.toString();
    expect(
      validateGrantForm(grant({ termAmount: max, termsTotal: "1", decimals: 0 })).valid,
    ).toBe(true);

    const tooBig = (MAX_I128 + BigInt(1)).toString();
    const result = validateGrantForm(
      grant({ termAmount: tooBig, termsTotal: "1", decimals: 0 }),
    );
    expect(result.valid).toBe(false);
    expect(result.errors.termAmount).toMatch(/maximum supported/i);
  });

  it("rejects an extremely long amount that overflows i128", () => {
    const result = validateGrantForm(
      grant({ termAmount: "9".repeat(200), decimals: 7 }),
    );
    expect(result.valid).toBe(false);
    expect(result.errors.termAmount).toMatch(/maximum supported/i);
  });

  it("rejects a total commitment (amount x terms) above i128", () => {
    const half = (MAX_I128 / BigInt(2) + BigInt(1)).toString();
    const result = validateGrantForm(
      grant({ termAmount: half, termsTotal: "2", decimals: 0 }),
    );
    expect(result.valid).toBe(false);
    expect(result.errors.termAmount).toMatch(/total commitment/i);
  });

  it("accepts a total commitment exactly at i128", () => {
    const result = validateGrantForm(
      grant({ termAmount: MAX_I128.toString(), termsTotal: "1", decimals: 0 }),
    );
    expect(result.valid).toBe(true);
  });

  it("rejects zero, negative, fractional and out-of-range term counts", () => {
    for (const bad of ["0", "-1", "-100", "1.5", "abc", "1e2", "", " "]) {
      const result = validateGrantForm(grant({ termsTotal: bad }));
      expect(result.valid, bad).toBe(false);
      expect(result.errors.termsTotal, bad).toBeTruthy();
    }

    expect(validateGrantForm(grant({ termsTotal: String(MAX_TERMS_TOTAL + 1) })).valid).toBe(
      false,
    );
    expect(validateGrantForm(grant({ termsTotal: "99999999999999999999999999999" })).errors
      .termsTotal).toMatch(/cannot exceed/i);
  });

  it("accepts the term-count boundaries 1 and 12", () => {
    expect(validateGrantForm(grant({ termsTotal: "1" })).valid).toBe(true);
    expect(validateGrantForm(grant({ termsTotal: String(MAX_TERMS_TOTAL) })).valid).toBe(
      true,
    );
  });

  it("rejects missing, malformed, special-character and very long addresses", () => {
    for (const bad of [
      "",
      "   ",
      "G123",
      `G${"A".repeat(55)}<script>`,
      "<script>alert(1)</script>",
      "g" + "A".repeat(55),
      "G" + "1".repeat(55), // 1 is not in the base32 alphabet
      `G${"A".repeat(55)}${"A".repeat(1000)}`,
    ]) {
      const result = validateGrantForm(grant({ beneficiary: bad }));
      expect(result.valid, bad).toBe(false);
      expect(result.errors.beneficiary, bad).toBeTruthy();
    }

    expect(validateGrantForm(grant({ institution: "" })).errors.institution).toBeTruthy();
    expect(validateGrantForm(grant({ institution: "nope" })).errors.institution).toBeTruthy();
  });
});

describe("validateInstitutionRegistration", () => {
  const base = { payout: PAYOUT, name: "Example University", country: "NG" };

  it("accepts a valid registration", () => {
    const result = validateInstitutionRegistration(base);
    expect(result.valid).toBe(true);
    expect(result.errors).toEqual({});
    expect(result.payout).toBe(PAYOUT);
  });

  it("accepts printable special characters and accented names", () => {
    const result = validateInstitutionRegistration({
      ...base,
      name: "St. Mary's — École Polytechnique (North)",
      country: "Côte d'Ivoire",
    });
    expect(result.valid).toBe(true);
  });

  it("rejects missing or invalid payout addresses", () => {
    for (const bad of ["", "G123", "not-an-address", `${PAYOUT}<img src=x>`]) {
      const result = validateInstitutionRegistration({ ...base, payout: bad });
      expect(result.valid, bad).toBe(false);
      expect(result.errors.payout, bad).toBeTruthy();
    }
  });

  it("rejects empty, over-long and control-character names", () => {
    expect(validateInstitutionRegistration({ ...base, name: "   " }).errors.name).toBeTruthy();
    expect(
      validateInstitutionRegistration({
        ...base,
        name: "A".repeat(MAX_INSTITUTION_NAME_LENGTH),
      }).valid,
    ).toBe(true);
    expect(
      validateInstitutionRegistration({
        ...base,
        name: "A".repeat(MAX_INSTITUTION_NAME_LENGTH + 1),
      }).errors.name,
    ).toMatch(/characters or fewer/i);
    expect(
      validateInstitutionRegistration({ ...base, name: "Bad\u0000Name" }).errors.name,
    ).toMatch(/invalid characters/i);
    expect(
      validateInstitutionRegistration({ ...base, name: "Line\nBreak" }).errors.name,
    ).toMatch(/invalid characters/i);
  });

  it("rejects empty, over-long and control-character countries", () => {
    expect(validateInstitutionRegistration({ ...base, country: "" }).errors.country).toBeTruthy();
    expect(
      validateInstitutionRegistration({
        ...base,
        country: "X".repeat(MAX_COUNTRY_LENGTH),
      }).valid,
    ).toBe(true);
    expect(
      validateInstitutionRegistration({
        ...base,
        country: "X".repeat(MAX_COUNTRY_LENGTH + 1),
      }).errors.country,
    ).toMatch(/characters or fewer/i);
    expect(
      validateInstitutionRegistration({ ...base, country: "NG\u007f" }).errors.country,
    ).toMatch(/invalid characters/i);
  });
});

describe("validateAdminAction", () => {
  const base = { grantId: 7, termIndex: 1, release: true };

  it("accepts a valid release and refund decision", () => {
    expect(validateAdminAction(base)).toMatchObject({
      valid: true,
      errors: {},
      grantId: 7,
      termIndex: 1,
      release: true,
    });
    expect(validateAdminAction({ ...base, release: false })).toMatchObject({
      valid: true,
      release: false,
    });
  });

  it("accepts numeric strings from form inputs", () => {
    expect(validateAdminAction({ grantId: "7", termIndex: "0", release: true })).toMatchObject(
      { valid: true, grantId: 7, termIndex: 0 },
    );
  });

  it("accepts boundary identifiers 0 and Number.MAX_SAFE_INTEGER", () => {
    expect(
      validateAdminAction({ grantId: 0, termIndex: 0, release: false }).valid,
    ).toBe(true);
    expect(
      validateAdminAction({
        grantId: Number.MAX_SAFE_INTEGER,
        termIndex: Number.MAX_SAFE_INTEGER,
        release: true,
      }).valid,
    ).toBe(true);
  });

  it("rejects negative, fractional, NaN and out-of-safe-range identifiers", () => {
    for (const bad of [-1, 1.5, NaN, Infinity, Number.MAX_SAFE_INTEGER + 1, "-1", "1.5", "1e3", "", "abc"]) {
      const result = validateAdminAction({ ...base, grantId: bad });
      expect(result.valid, String(bad)).toBe(false);
      expect(result.errors.grantId, String(bad)).toBeTruthy();
    }
    for (const bad of [-1, 0.5, NaN, "-1", "1.5", ""]) {
      const result = validateAdminAction({ ...base, termIndex: bad });
      expect(result.valid, String(bad)).toBe(false);
      expect(result.errors.termIndex, String(bad)).toBeTruthy();
    }
  });

  it("rejects a missing or non-boolean decision", () => {
    for (const bad of [undefined, null, 1, 0, "true"]) {
      const result = validateAdminAction({
        ...base,
        release: bad as unknown as boolean,
      });
      expect(result.valid).toBe(false);
      expect(result.errors.release).toBeTruthy();
      expect(result.release).toBe(false);
    }
  });
});
