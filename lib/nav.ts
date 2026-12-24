// Navigation model and role logic, kept free of React so the "which links does
// this wallet see" decision can be unit-tested directly.
//
// A wallet can hold more than one role at once (a sponsor may also run a
// registered institution), so a role is a membership, not a single value.

import { api, type Grant } from "./api";

export type Role = "sponsor" | "institution" | "admin";

export interface NavItem {
  href: string;
  label: string;
  /// Roles this link is tailored for. Omitted means it is a baseline link,
  /// shown to everyone (connected or not).
  roles?: Role[];
}

/// The full navigation, in display order. Baseline links (no `roles`) are the
/// entry points anyone needs — including "Fund a grant", so a brand-new wallet
/// is never trapped without a way to become a sponsor.
export const NAV_ITEMS: readonly NavItem[] = [
  { href: "/", label: "Dashboard" },
  { href: "/analytics", label: "Analytics" },
  { href: "/institutions", label: "Institutions" },
  { href: "/sponsor", label: "Fund a grant" },
  { href: "/portfolio", label: "My grants", roles: ["sponsor"] },
  { href: "/institution", label: "Institution", roles: ["institution"] },
  { href: "/admin", label: "Disputes", roles: ["admin"] },
  { href: "/help", label: "Help" },
];

/// The links to show for a set of roles.
///
/// Before a wallet connects (`roles` is null) the whole menu is shown, so the
/// app stays fully explorable and anonymous browsing is unchanged. Once a
/// wallet is connected, each role-gated link is shown only when the wallet
/// actually holds that role; baseline links are always shown.
export function visibleNavItems(
  roles: ReadonlySet<Role> | null,
  items: readonly NavItem[] = NAV_ITEMS,
): NavItem[] {
  if (roles === null) return [...items];
  return items.filter(
    (item) => !item.roles || item.roles.some((r) => roles.has(r)),
  );
}

export interface RoleSignals {
  /// The escrow contract names this wallet as its dispute-resolution admin.
  isAdmin: boolean;
  /// This wallet is a registered institution.
  isInstitution: boolean;
  /// How many grants this wallet has funded as a sponsor.
  sponsorGrantCount: number;
}

/// Turns raw signals into the set of roles a wallet holds. A wallet with no
/// detected role returns an empty set (it still sees the baseline links).
export function deriveRoles(signals: RoleSignals): Set<Role> {
  const roles = new Set<Role>();
  if (signals.sponsorGrantCount > 0) roles.add("sponsor");
  if (signals.isInstitution) roles.add("institution");
  if (signals.isAdmin) roles.add("admin");
  return roles;
}

/// The data sources role detection needs. Narrowed to the two read-only API
/// calls plus an injectable admin check so detection can be tested without a
/// wallet or a live contract.
export interface RoleDetectionDeps {
  grants: (filters?: { sponsor?: string }) => Promise<Grant[]>;
  institution: (address: string) => Promise<unknown>;
  /// Resolves true when `address` is the escrow admin. Reading the admin needs
  /// a contract simulation, so it is supplied by the caller rather than hard-
  /// wired here; a detector with no admin check treats everyone as non-admin.
  isAdmin?: (address: string) => Promise<boolean>;
}

/// Detects a connected wallet's roles from backend and (optionally) on-chain
/// data. Each probe fails closed — an unreachable backend or a wallet that is
/// simply not an institution yields "not that role" rather than an error — so
/// the navigation degrades to the baseline links instead of breaking.
export async function detectRoles(
  address: string,
  deps: RoleDetectionDeps = api,
): Promise<Set<Role>> {
  const [sponsorGrantCount, isInstitution, isAdmin] = await Promise.all([
    deps
      .grants({ sponsor: address })
      .then((g) => g.length)
      .catch(() => 0),
    deps
      .institution(address)
      .then(() => true)
      .catch(() => false),
    deps.isAdmin ? deps.isAdmin(address).catch(() => false) : Promise.resolve(false),
  ]);
  return deriveRoles({ sponsorGrantCount, isInstitution, isAdmin });
}
