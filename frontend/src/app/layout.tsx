import type { Metadata, Viewport } from "next";
import { IBM_Plex_Sans, JetBrains_Mono } from "next/font/google";
import "./globals.css";

const ibmPlexSans = IBM_Plex_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-sans",
  display: "swap",
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  variable: "--font-mono",
  display: "swap",
});

export const metadata: Metadata = {
  title: "NafasFin — Bikin dompet lebih lega, kelola keuangan tanpa sesak",
  description:
    "Webapp manajemen kesadaran finansial pribadi untuk Gen Z & Milenial: Daily Tracker, Subscription Vault, dan Receipt Scanner OCR.",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#5156be",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="id" className={`${ibmPlexSans.variable} ${jetbrainsMono.variable}`} suppressHydrationWarning>
      <body className="min-h-screen bg-white font-sans text-slate-800 antialiased dark:bg-zinc-700 dark:text-gray-100">
        {children}
      </body>
    </html>
  );
}
