import type { Metadata, Viewport } from "next";
import { Geist_Mono, Plus_Jakarta_Sans } from "next/font/google";
import type { ReactNode } from "react";
import { PwaRuntime } from "@/components/custom-ui/pwa/pwa-runtime";
import { ThemeProvider } from "@/components/custom-ui/theme/theme-provider";
import { FinancePatternBackground } from "@/components/custom-ui/finance-pattern-background";
import { Toaster } from "@/components/ui/sonner";
import "./globals.css";

const plusJakartaSans = Plus_Jakarta_Sans({
  variable: "--font-plus-jakarta-sans",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  display: "swap",
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  applicationName: "Monetra",
  title: {
    default: "Monetra",
    template: "%s | Monetra",
  },
  description: "Kelola saldo, transaksi, dan arus kas pribadi dengan Monetra.",
  manifest: "/manifest.webmanifest",
  icons: {
    icon: [
      { url: "/icons/monetra-icon.svg", sizes: "any", type: "image/svg+xml" },
      {
        url: "/icons/monetra-icon-192.png",
        sizes: "192x192",
        type: "image/png",
      },
      {
        url: "/icons/monetra-icon-512.png",
        sizes: "512x512",
        type: "image/png",
      },
    ],
    apple: "/icons/monetra-icon-192.png",
  },
};

export const viewport: Viewport = {
  themeColor: "#101312",
  colorScheme: "light dark",
};

export default function RootLayout({
  children,
}: Readonly<{ children: ReactNode }>) {
  return (
    <html lang="id" suppressHydrationWarning>
      <body
        className={`${plusJakartaSans.variable} ${geistMono.variable} min-h-screen antialiased`}
      >
        <ThemeProvider>
          <PwaRuntime />
          <FinancePatternBackground />
          <Toaster position="top-center" />

          {children}
        </ThemeProvider>
      </body>
    </html>
  );
}
