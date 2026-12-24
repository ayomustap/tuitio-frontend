import { CreateGrantForm } from "@/components/CreateGrantForm";
import { t } from "@/lib/i18n";

export const dynamic = "force-dynamic";

export default function SponsorPage() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">{t("sponsor.title")}</h1>
        <p className="mt-2 max-w-2xl text-sm text-neutral-400">
          {t("sponsor.intro")}
        </p>
      </div>
      <div className="max-w-xl rounded-lg border border-neutral-800 bg-neutral-900/50 p-6">
        <CreateGrantForm />
      </div>
    </div>
  );
}
