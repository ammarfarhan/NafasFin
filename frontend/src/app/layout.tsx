import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "NafasFin — Bikin dompet lebih lega, kelola keuangan tanpa sesak",
  description:
    "Webapp manajemen kesadaran finansial pribadi untuk Gen Z & Milenial: Daily Tracker, Subscription Vault, dan Receipt Scanner OCR.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="id">
      <body className="min-h-screen font-sans antialiased">{children}</body>
    </html>
  );
}
