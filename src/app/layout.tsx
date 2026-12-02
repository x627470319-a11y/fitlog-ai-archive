import type { Metadata, Viewport } from "next";
import { AppShell } from "@/components/AppShell";
import { ChunkLoadRecovery } from "@/components/ChunkLoadRecovery";
import { OfflineRuntime } from "@/components/OfflineRuntime";
import { HScrollFade } from "@/components/HScrollFade";
import "@/components/offline.css";
import "./theme.css";
import "./globals.css";
import "./skin.css";
import "./polish.css";
import "./qa2.css";
import "./mobile.css";
import "./mobile-fit.css";
import "./design-system.css";
import "./align.css";
import { THEME_BOOT_SCRIPT } from "@/lib/shared/theme";

export const metadata: Metadata = {
  // QA2 #24: one brand spelling ("FitLog") and a per-page prefix.
  title: { default: "燃记 AI · FitLog", template: "%s · 燃记 FitLog" },
  description: "饮食训练助手",
  // iPhone「添加到主屏幕」: full-screen standalone with the 燃记 icon (opaque 180px, iOS ignores manifest icons).
  appleWebApp: { capable: true, title: "燃记", statusBarStyle: "default" },
  // Explicit rel=icon: with a basePath the browser otherwise falls back to /favicon.ico at the site root (404 on every page).
  icons: {
    icon: [
      { url: `${process.env.NEXT_PUBLIC_BASE_PATH?.trim().replace(/\/$/, "") || ""}/brand/ranji-icon.svg`, type: "image/svg+xml" },
      { url: `${process.env.NEXT_PUBLIC_BASE_PATH?.trim().replace(/\/$/, "") || ""}/brand/icon-192.png`, sizes: "192x192", type: "image/png" }
    ],
    apple: [{ url: `${process.env.NEXT_PUBLIC_BASE_PATH?.trim().replace(/\/$/, "") || ""}/brand/apple-touch-icon.png`, sizes: "180x180" }]
  },
  other: { "apple-mobile-web-app-capable": "yes" }
};

// #30: edge-to-edge aware viewport so env(safe-area-inset-*) works (iOS home bar, Android gesture bar);
// the keyboard resizes the layout instead of pushing fixed bars over it.
export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  interactiveWidget: "resizes-content"
};

export default function RootLayout({
  children
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="zh-CN" data-palette="dawn" data-skin="soft" data-muscle-style="group" suppressHydrationWarning>
      <head>
        <meta name="theme-color" content="#FAF3EB" />
        <script dangerouslySetInnerHTML={{ __html: THEME_BOOT_SCRIPT }} />
      </head>
      <body>
        <HScrollFade />
        <ChunkLoadRecovery />
        <OfflineRuntime />
        <AppShell>{children}</AppShell>
      </body>
    </html>
  );
}
