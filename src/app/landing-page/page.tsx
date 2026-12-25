import type { Metadata } from "next";
import { LandingPageView } from "@/components/views/landing-page/landing-page-view";

export const metadata: Metadata = {
  title: "Keuangan pribadi yang lebih jelas",
  description:
    "Catat transaksi, pahami saldo, dan ikuti arus kas pribadi dalam satu aplikasi Monetra.",
};

export default function LandingPage() {
  return <LandingPageView />;
}
