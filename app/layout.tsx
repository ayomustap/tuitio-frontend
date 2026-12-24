import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import { WalletProvider } from "@/components/WalletProvider";
import { SiteNav } from "@/components/SiteNav";
import { BackendStatus } from "@/components/BackendStatus";
import { AnalyticsProvider } from "@/components/AnalyticsProvider";
import { FeatureFlagProvider } from "@/components/FeatureFlagProvider";
import { TestnetBanner } from "@/components/TestnetBanner";
import {
  OfflineIndicator,
  ServiceWorkerRegistrar,
} from "@/components/OfflineSupport";
import { siteUrl } from "@/lib/brand";
import { locale, t } from "@/lib/i18n";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
  display: "swap",
  preload: true,
  fallback: ["system-ui", "sans-serif"],
  adjustFontFallback: true,
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
  display: "swap",
  preload: true,
  fallback: ["ui-monospace", "monospace"],
  adjustFontFallback: true,
});

export const metadata: Metadata = {
  metadataBase: siteUrl(process.env.NEXT_PUBLIC_SITE_URL),
  title: t("app.title"),
  description: t("app.description"),
  openGraph: { type: "website", siteName: t("app.name") },
  twitter: { card: "summary_large_image" },
  manifest: "/manifest.webmanifest",
  appleWebApp: {
    capable: true,
    title: "Tuitio",
    statusBarStyle: "black-translucent",
  },
  icons: {
    icon: [
      { url: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { url: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
    ],
    apple: [{ url: "/icons/apple-touch-icon.png", sizes: "180x180", type: "image/png" }],
  },
};

export const viewport: Viewport = {
  themeColor: "#0a0a0a",
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang={locale} className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}>
      <body className="min-h-full bg-neutral-950 text-neutral-100">
        <WalletProvider>
          <FeatureFlagProvider>
            <TestnetBanner />
            <ServiceWorkerRegistrar />
            <OfflineIndicator />
            <AnalyticsProvider />
            <BackendStatus />
            <header className="border-b border-neutral-800">
              <SiteNav />
            </header>
            <main className="mx-auto max-w-5xl px-6 py-8">{children}</main>
            <footer className="border-t border-neutral-800 py-6 text-center text-xs text-neutral-500">
              {t("app.footer")}
            </footer>
          </FeatureFlagProvider>
        </WalletProvider>
      </body>
    </html>
  );
}
