import type { Metadata, Viewport } from "next";
import { GeistSans } from "geist/font/sans";
import { GeistMono } from "geist/font/mono";
import "@fontsource/instrument-serif/400.css";
import "@fontsource/instrument-serif/400-italic.css";
import "./globals.css";
import { Suspense } from "react";
import { ConfirmHost } from "@/components/confirm-dialog";
import { NavProgress } from "@/components/nav-progress";

export const metadata: Metadata = {
  title: { default: "BeyonCRM — Build the CRM your business actually runs on", template: "%s · BeyonCRM" },
  description: "Describe your business, get a working CRM in minutes. Hosted on your own domain, with encryption, audit logs and MFA built in.",
};

export const viewport: Viewport = { themeColor: "#07080c" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    // suppressHydrationWarning: browser extensions add attributes to <html>/<body> (e.g. location="…")
    // before React loads. It only silences attribute mismatches on these two tags, not their children.
    <html lang="en" className={`${GeistSans.variable} ${GeistMono.variable}`} suppressHydrationWarning>
      <body suppressHydrationWarning>
        <Suspense><NavProgress /></Suspense>
        {children}
        <ConfirmHost />
      </body>
    </html>
  );
}
