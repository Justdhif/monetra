import Image from "next/image";
import Link from "next/link";
import {
  ArrowDownLeft,
  ArrowUpRight,
  ArrowLeftRight,
} from "lucide-react";
import { LandingPageHeaderAction } from "@/components/custom-ui/auth/landing-page-header-action";
import { InstallAppButton } from "@/components/custom-ui/pwa/install-app-button";

const previewTransactions = [
  {
    label: "Gaji bulanan",
    detail: "Pemasukan · Bank utama",
    amount: "+Rp 6.800.000",
    icon: ArrowDownLeft,
    amountClassName: "text-income",
  },
  {
    label: "Belanja kebutuhan",
    detail: "Pengeluaran · Kartu debit",
    amount: "-Rp 84.500",
    icon: ArrowUpRight,
    amountClassName: "text-foreground",
  },
  {
    label: "Pindah ke tabungan",
    detail: "Transfer · Bank utama",
    amount: "Rp 500.000",
    icon: ArrowLeftRight,
    amountClassName: "text-foreground",
  },
];

const productFeatures = [
  {
    number: "01",
    title: "Saldo dari semua akun",
    description:
      "Lihat posisi uang di bank, tunai, dan e-wallet tanpa menghitungnya satu per satu.",
  },
  {
    number: "02",
    title: "Arus kas yang mudah ditelusuri",
    description:
      "Catat pemasukan, pengeluaran, dan transfer agar perubahan saldo punya konteks.",
  },
  {
    number: "03",
    title: "Anggaran yang tetap sederhana",
    description:
      "Pantau pengeluaran berdasarkan kategori dan periode, tanpa alur yang berlebihan.",
  },
];

export function LandingPageView() {
  return (
    <div className="min-h-screen bg-background text-foreground">
      <Link
        className="sr-only fixed left-4 top-4 z-50 rounded-lg bg-primary px-4 py-3 text-primary-foreground focus:not-sr-only"
        href="#landing-content"
      >
        Lewati ke konten utama
      </Link>

      <header className="mx-auto flex min-h-20 w-full max-w-7xl items-center justify-between gap-4 px-5 sm:px-8">
        <Link
          aria-label="Monetra, halaman utama"
          className="inline-flex min-h-11 items-center gap-3 rounded-lg focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring"
          href="/landing-page"
        >
          <Image
            alt=""
            className="size-9"
            height={36}
            src="/icons/monetra-icon-192.png"
            width={36}
          />
          <span className="text-lg font-semibold tracking-tight">Monetra</span>
        </Link>
        <LandingPageHeaderAction />
      </header>

      <main id="landing-content">
        <section
          aria-labelledby="landing-title"
          className="mx-auto grid w-full max-w-7xl gap-12 px-5 pb-20 pt-10 sm:px-8 sm:pb-24 sm:pt-14 lg:min-h-[calc(100svh-5rem)] lg:grid-cols-[minmax(0,0.82fr)_minmax(0,1.18fr)] lg:items-center lg:gap-14 lg:py-16"
        >
          <div className="max-w-xl">
            <p className="text-sm font-semibold text-primary">
              Keuangan pribadi, tanpa tebakan
            </p>
            <h1
              className="mt-5 max-w-[12ch] text-4xl leading-[1.08] font-semibold tracking-tight sm:text-5xl lg:text-6xl"
              id="landing-title"
            >
              Uangmu tercatat. Arahmu lebih jelas.
            </h1>
            <p className="mt-6 max-w-lg text-base leading-7 text-muted-foreground sm:text-lg sm:leading-8">
              Satukan saldo akun, transaksi, dan anggaran dalam satu ruang
              keuangan pribadi yang mudah dipahami.
            </p>
            <div className="mt-8 flex flex-col items-start gap-4 sm:flex-row sm:items-center">
              <InstallAppButton />
              <Link
                className="inline-flex min-h-11 items-center rounded-lg px-3 text-sm font-medium text-foreground underline decoration-border underline-offset-4 transition-colors hover:text-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                href="/login"
              >
                Masuk ke Monetra
              </Link>
            </div>
            <p className="mt-4 max-w-md text-sm leading-6 text-muted-foreground">
              Pasang di layar utama dari browser yang mendukung. Data transaksi
              pribadi tetap berada di balik login.
            </p>
          </div>

          <figure className="mx-auto w-full max-w-2xl lg:ml-auto">
            <div className="rounded-3xl border border-border bg-surface p-4 shadow-xl shadow-foreground/5 sm:p-6">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="text-sm font-semibold">Ringkasan keuangan</p>
                  <p className="mt-1 text-xs text-muted-foreground">
                    Semua akun aktif
                  </p>
                </div>
              </div>

              <div className="mt-7 rounded-2xl bg-surface-elevated p-5 sm:p-6">
                <p className="text-sm text-foreground/70">Total saldo</p>
                <p className="mt-2 text-3xl font-semibold tracking-tight tabular-nums sm:text-4xl">
                  Rp 8.450.000
                </p>
                <div className="mt-6 grid grid-cols-2 gap-4 border-t border-border pt-4">
                  <div>
                    <p className="text-xs text-foreground/70">Pemasukan</p>
                    <p className="mt-1 text-sm font-semibold text-income tabular-nums">
                      Rp 6.800.000
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-foreground/70">Pengeluaran</p>
                    <p className="mt-1 text-sm font-semibold text-foreground tabular-nums">
                      Rp 2.150.000
                    </p>
                  </div>
                </div>
              </div>

              <div className="mt-6">
                <div className="flex items-center justify-between gap-3">
                  <h2 className="text-sm font-semibold">Transaksi terbaru</h2>
                  <span className="text-xs text-muted-foreground">
                    Bulan ini
                  </span>
                </div>
                <ul className="mt-2 divide-y divide-border">
                  {previewTransactions.map(
                    ({
                      label,
                      detail,
                      amount,
                      icon: Icon,
                      amountClassName,
                    }) => (
                      <li
                        className="flex items-center gap-3 py-3"
                        key={label}
                      >
                        <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-surface-elevated text-primary">
                          <Icon aria-hidden="true" className="size-4" />
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-sm font-medium">
                            {label}
                          </span>
                          <span className="mt-0.5 block truncate text-xs text-muted-foreground">
                            {detail}
                          </span>
                        </span>
                        <span
                          className={`shrink-0 text-right text-sm font-medium tabular-nums ${amountClassName}`}
                        >
                          {amount}
                        </span>
                      </li>
                    ),
                  )}
                </ul>
              </div>
            </div>
          </figure>
        </section>

        <section
          aria-labelledby="clarity-title"
        >
          <div className="mx-auto grid w-full max-w-7xl gap-10 px-5 py-16 sm:px-8 sm:py-20 lg:grid-cols-[0.8fr_1.2fr] lg:gap-20 lg:py-24">
            <div className="max-w-md">
              <p className="text-sm font-medium text-muted-foreground">
                Dari saldo sampai arus kas
              </p>
              <h2
                className="mt-4 text-3xl leading-tight font-semibold tracking-tight sm:text-4xl"
                id="clarity-title"
              >
                Setiap angka punya konteks.
              </h2>
              <p className="mt-5 text-base leading-7 text-muted-foreground">
                Pahami bukan hanya berapa uang yang tersisa, tapi juga dari mana
                uang datang dan ke mana ia bergerak.
              </p>
            </div>

            <ol className="divide-y divide-border">
              {productFeatures.map(({ number, title, description }) => (
                <li
                  className="grid gap-3 py-5 first:pt-0 last:pb-0 sm:grid-cols-[3rem_1fr] sm:gap-5"
                  key={number}
                >
                  <span className="text-sm font-medium text-muted-foreground tabular-nums">
                    {number}
                  </span>
                  <div>
                    <h3 className="text-lg font-semibold">{title}</h3>
                    <p className="mt-2 max-w-xl text-sm leading-6 text-muted-foreground">
                      {description}
                    </p>
                  </div>
                </li>
              ))}
            </ol>
          </div>
        </section>

        <section className="mx-auto w-full max-w-7xl px-5 py-12 sm:px-8 sm:py-16">
          <div>
            <p className="text-sm font-semibold text-primary">Monetra</p>
            <p className="mt-2 text-sm leading-6 text-muted-foreground">
              Pencatatan keuangan pribadi yang jelas, di web maupun layar utama.
            </p>
            <p className="mt-2 text-xs leading-5 text-muted-foreground">
              Akses offline terbatas pada shell aplikasi dan aset statis.
              Pencatatan transaksi offline belum tersedia.
            </p>
          </div>
        </section>
      </main>
    </div>
  );
}
