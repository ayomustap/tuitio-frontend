import { api } from "@/lib/api";
import { InstitutionsList } from "@/components/InstitutionsList";
import { t } from "@/lib/i18n";

export const dynamic = "force-dynamic";

export default async function Institutions() {
  const institutions = await api.institutions().catch(() => []);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">{t("institutions.title")}</h1>
        <p className="mt-2 max-w-2xl text-sm text-neutral-400">
          {t("institutions.intro")}
        </p>
      </div>
      <InstitutionsList institutions={institutions} />
    </div>
  );
}
