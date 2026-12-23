"use client";

// The header navigation. Role-aware: a connected wallet sees the links that
// match what it can actually do, while an anonymous visitor sees the whole
// menu so the app stays fully explorable.
//
// From the `md` breakpoint up the links sit inline. Below it they collapse
// into a disclosure menu behind a hamburger button.

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { WalletButton } from "./WalletButton";
import { useWalletRoles } from "./useWalletRoles";
import { visibleNavItems } from "@/lib/nav";

const MENU_ID = "site-menu";

export function SiteNav() {
  const roles = useWalletRoles();
  const items = visibleNavItems(roles);
  const pathname = usePathname();
  const buttonRef = useRef<HTMLButtonElement>(null);
  const [open, setOpen] = useState(false);
  const [openPath, setOpenPath] = useState(pathname);

  // Close the menu on any route change, including back/forward. Adjusting state
  // during render avoids painting the new page with the menu still open.
  if (pathname !== openPath) {
    setOpenPath(pathname);
    setOpen(false);
  }

  // Escape closes the menu and hands focus back to the button that opened it.
  useEffect(() => {
    if (!open) return;
    function onKeyDown(e: KeyboardEvent) {
      if (e.key !== "Escape") return;
      setOpen(false);
      buttonRef.current?.focus();
    }
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [open]);

  return (
    <nav aria-label="Main" className="mx-auto max-w-5xl px-6 py-4">
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-3 md:gap-6">
          <button
            ref={buttonRef}
            type="button"
            onClick={() => setOpen((o) => !o)}
            aria-expanded={open}
            aria-controls={MENU_ID}
            aria-label={open ? "Close menu" : "Open menu"}
            className="-ml-2 rounded-md p-2 text-neutral-300 hover:bg-neutral-900 md:hidden"
          >
            <svg
              aria-hidden
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              className="h-5 w-5"
            >
              <path d={open ? "M6 6l12 12M18 6L6 18" : "M4 7h16M4 12h16M4 17h16"} />
            </svg>
          </button>
          <Link href="/" onClick={() => setOpen(false)} className="font-semibold tracking-tight">
            Tuitio
          </Link>
          <div className="hidden gap-4 text-sm text-neutral-400 md:flex">
            {items.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                aria-current={pathname === item.href ? "page" : undefined}
                className="hover:text-neutral-100 aria-[current=page]:text-neutral-100"
              >
                {item.label}
              </Link>
            ))}
          </div>
        </div>
        <WalletButton />
      </div>

      <ul
        id={MENU_ID}
        hidden={!open}
        className="mt-3 space-y-1 border-t border-neutral-800 pt-3 text-sm text-neutral-400 md:hidden"
      >
        {items.map((item) => (
          <li key={item.href}>
            <Link
              href={item.href}
              onClick={() => setOpen(false)}
              aria-current={pathname === item.href ? "page" : undefined}
              className="block rounded-md px-2 py-2 hover:bg-neutral-900 hover:text-neutral-100 aria-[current=page]:bg-neutral-900 aria-[current=page]:text-neutral-100"
            >
              {item.label}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
