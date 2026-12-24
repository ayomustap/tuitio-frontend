// Minimal i18n layer. It is a pure lookup, so it works the same in server and
// client components. To add a locale: add a catalogue typed as `Catalog` to
// `catalogs`, then choose `locale` from the request or a user setting.
import { createElement, Fragment, type ReactNode } from "react";
import { en } from "./en";

export type MessageKey = keyof typeof en;
export type Catalog = Readonly<Record<MessageKey, string>>;

export const locale = "en";
const catalogs: Record<typeof locale, Catalog> = { en };

const PLACEHOLDER = /\{(\w+)\}/g;

/** The message for `key`, with `{name}` placeholders filled from `values`. */
export function t(key: MessageKey, values: Record<string, string | number> = {}): string {
  return catalogs[locale][key].replace(PLACEHOLDER, (match, name: string) =>
    name in values ? String(values[name]) : match,
  );
}

/** Like `t`, for messages whose placeholders are elements, such as a link. */
export function tRich(key: MessageKey, values: Record<string, ReactNode>): ReactNode[] {
  // split() with a capture group alternates literal text and placeholder names.
  return catalogs[locale][key].split(PLACEHOLDER).map((part, i) => {
    if (i % 2 === 0) return part;
    return createElement(Fragment, { key: i }, part in values ? values[part] : `{${part}}`);
  });
}

/** Picks the `.one` or `.other` form of `base` for `count`. */
export function tPlural(base: "sweep.term", count: number): string {
  const form = new Intl.PluralRules(locale).select(count) === "one" ? "one" : "other";
  return t(`${base}.${form}`);
}

/** Translates a status or event code from the API, falling back to the code. */
export function tCode(
  group: "grantStatus" | "termStatus" | "institutionStatus" | "activity",
  code: string,
): string {
  const key = `${group}.${code}`;
  return Object.hasOwn(catalogs[locale], key) ? t(key as MessageKey) : code;
}
