import { SponsorPortfolio } from "@/components/SponsorPortfolio";
import { t } from "@/lib/i18n";
import { SponsorSettlementAlert } from "@/components/SponsorSettlementAlert";

export const metadata = {
  title: `${t("portfolio.title")} — ${t("app.name")}`,
  description: t("portfolio.description"),
};

export default function PortfolioPage() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">{t("portfolio.title")}</h1>
        <p className="mt-2 max-w-2xl text-sm text-neutral-400">
          {t("portfolio.intro")}
        </p>
      </div>
      <SponsorSettlementAlert />
      <SponsorPortfolio />
    </div>
  );
}
