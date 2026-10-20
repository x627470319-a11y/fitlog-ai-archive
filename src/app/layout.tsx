import type { Metadata } from "next";
import { AppShell } from "@/components/AppShell";
import { ChunkLoadRecovery } from "@/components/ChunkLoadRecovery";
import "./theme.css";
import "./globals.css";
import "./skin.css";
import { THEME_BOOT_SCRIPT } from "@/lib/shared/theme";

export const metadata: Metadata = {
  title: "燃记 AI · FitLog",
  description: "饮食训练助手"
};

export default function RootLayout({
  children
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="zh-CN" data-palette="dawn" data-skin="soft" suppressHydrationWarning>
      <head>
        <meta name="theme-color" content="#FFF4EA" />
        <script dangerouslySetInnerHTML={{ __html: THEME_BOOT_SCRIPT }} />
      </head>
      <body>
        <ChunkLoadRecovery />
        <AppShell>{children}</AppShell>
      </body>
    </html>
  );
}
