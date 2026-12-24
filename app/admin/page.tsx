import { AdminPanel } from "@/components/AdminPanel";
import { t } from "@/lib/i18n";

export const metadata = {
  title: `${t("admin.title")} — ${t("app.name")}`,
  description: t("admin.description"),
};

export default function AdminPage() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">{t("admin.title")}</h1>
        <p className="mt-2 max-w-2xl text-sm text-neutral-400">
          {t("admin.intro")}
        </p>
      </div>
      <AdminPanel />
    </div>
  );
}
