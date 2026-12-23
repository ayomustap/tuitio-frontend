"use client";

// A small controlled search box. Debouncing lives in the consumer (via
// useDebouncedValue) so the input itself stays instant and only the derived,
// debounced value drives filtering or requests (#62).

/**
 * Controlled search input. Debounce the value in the consumer with
 * `useDebouncedValue` so typing stays instant.
 *
 * @param props.value - Current input value.
 * @param props.onChange - Called with the new value on each change.
 * @param props.label - Accessible name mapped to `aria-label`.
 * @param props.placeholder - Optional placeholder text.
 */
export function SearchInput({
  value,
  onChange,
  placeholder,
  label,
}: {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  label: string;
}) {
  return (
    <input
      type="search"
      value={value}
      onChange={(e) => onChange(e.target.value)}
      placeholder={placeholder}
      aria-label={label}
      className="w-full rounded-md border border-neutral-800 bg-neutral-900/50 px-3 py-2 text-sm text-neutral-200 placeholder:text-neutral-500 focus:border-neutral-600 focus:outline-none"
    />
  );
}
