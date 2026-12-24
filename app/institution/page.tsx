import { InstitutionDashboard } from "@/components/InstitutionDashboard";
import { t } from "@/lib/i18n";

export const metadata = {
  title: `${t("institution.title")} — ${t("app.name")}`,
  description: t("institution.description"),
};

export default function InstitutionPage() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">{t("institution.title")}</h1>
        <p className="mt-2 max-w-2xl text-sm text-neutral-400">
          {t("institution.intro")}
        </p>
      </div>
      <InstitutionDashboard />
    </div>
  );
}
