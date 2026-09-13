import type { Metadata } from "next";
import { AppShell } from "@/components/AppShell";
import { ChunkLoadRecovery } from "@/components/ChunkLoadRecovery";
import "./globals.css";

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
    <html lang="zh-CN">
      <body>
        <ChunkLoadRecovery />
        <AppShell>{children}</AppShell>
      </body>
    </html>
  );
}
