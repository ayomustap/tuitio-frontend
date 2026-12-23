import { OfflineGrants } from "@/components/OfflineGrants";

export const dynamic = "force-static";

export const metadata = {
  title: "Offline — Tuitio",
  description: "Cached grants available for read-only viewing while offline.",
};

export default function OfflinePage() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Offline — cached grants</h1>
        <p className="mt-2 max-w-2xl text-sm text-neutral-400">
          This is a read-only copy of grants you have viewed on this device.
          Actions such as funding, attesting, disputing and releasing are
          disabled until you reconnect.
        </p>
      </div>
      <OfflineGrants />
    </div>
  );
}
