import Link from "next/link";
import { t } from "@/lib/i18n";

// Shown for any unmatched route, and whenever a page calls notFound().
export default function NotFound() {
  return (
    <div className="mx-auto max-w-lg space-y-4 py-16 text-center">
      <h2 className="text-xl font-semibold tracking-tight">{t("notFound.title")}</h2>
      <p className="text-sm text-neutral-400">
        {t("notFound.body")}
      </p>
      <Link
        href="/"
        className="inline-block rounded-md border border-neutral-700 bg-neutral-900 px-4 py-2 text-sm text-neutral-100 transition-colors hover:bg-neutral-800"
      >
        {t("notFound.back")}
      </Link>
    </div>
  );
}
