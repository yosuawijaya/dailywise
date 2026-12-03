import type { Metadata, Viewport } from "next";
import { Suspense } from "react";
import { Plus_Jakarta_Sans } from "next/font/google";
import "./globals.css";
import { AppProviders } from "@/components/providers/AppProviders";
import { AppShell } from "@/components/navigation/AppShell";

const plusJakartaSans = Plus_Jakarta_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-plus-jakarta",
  display: "swap",
});

export const metadata: Metadata = {
  title: "Dailywise | Smart Daily Budgeting",
  description:
    "Know what you can safely spend today, even when your upcoming expenses are uncertain. Local-first personal budgeting.",
  manifest: "/manifest.json",
  icons: {
    icon: [
      { url: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { url: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
    ],
    apple: [{ url: "/icons/icon-192.png", sizes: "192x192", type: "image/png" }],
  },
  appleWebApp: {
    capable: true,
    statusBarStyle: "black-translucent",
    title: "Dailywise",
  },
};

export const viewport: Viewport = {
  themeColor: "#0B0C0F",
  colorScheme: "dark",
  viewportFit: "cover",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${plusJakartaSans.variable} dark h-full bg-[#0B0C0F] text-[#F3F5F8]`}
      style={{ colorScheme: "dark", backgroundColor: "#0B0C0F" }}
      suppressHydrationWarning
    >
      <body className="min-h-full bg-[#0B0C0F] text-[#F3F5F8] font-sans antialiased">
        <AppProviders>
          <Suspense fallback={<div className="min-h-dvh bg-[var(--bg)]" />}>
            <AppShell>{children}</AppShell>
          </Suspense>
        </AppProviders>
      </body>
    </html>
  );
}
