import { SettingsTabs } from "@/components/settings-tabs";

export const metadata = { title: { template: "%s · Settings · BeyonCRM", default: "Settings" } };

export default function SettingsLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="page-w py-10">
      <div className="eyebrow mb-2">Settings</div>
      <h1 className="text-[26px] leading-tight font-semibold tracking-[-0.02em] mb-8">Your account</h1>
      <div className="grid grid-cols-[minmax(0,1fr)] md:grid-cols-[240px_minmax(0,1fr)] gap-6 md:gap-10 items-start">
        <div className="min-w-0 md:sticky md:top-20"><SettingsTabs /></div>
        <div className="min-w-0 space-y-6">{children}</div>
      </div>
    </div>
  );
}
