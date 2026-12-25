"use client";

import { useActionState } from "react";
import {
  createWhatsAppLinkCodeAction,
  removeWhatsAppConnectionAction,
  type WhatsAppActionState,
} from "@/app/(app)/actions";
import { Button } from "@/components/ui/button";
import {
  Check,
  ChevronRight,
  Info,
  Link2,
  MessageCircle,
  Phone,
  Unlink,
} from "lucide-react";

type Connection = { waIdSuffix: string } | null;

const initialState: WhatsAppActionState = { message: "", success: false };

export function WhatsAppConnectionCard({
  configured,
  connection,
}: {
  configured: boolean;
  connection: Connection;
}) {
  const [linkState, linkAction, linkPending] = useActionState(
    createWhatsAppLinkCodeAction,
    initialState,
  );
  const [removeState, removeAction, removePending] = useActionState(
    removeWhatsAppConnectionAction,
    initialState,
  );
  const isConnected = Boolean(connection && configured);
  const statusLabel = connection
    ? configured
      ? "Terhubung"
      : "Perlu konfigurasi"
    : configured
      ? "Belum tertaut"
      : "Belum tersedia";
  const statusClassName = isConnected
    ? "border-emerald-200/20 bg-emerald-400/15 text-emerald-100"
    : "border-white/15 bg-white/5 text-white/75";
  const indicatorClassName = isConnected
    ? "bg-emerald-300"
    : "bg-white/50";
  const description = !configured
    ? connection
      ? "Nomor WhatsApp tersimpan, tetapi integrasi server perlu dikonfigurasi sebelum digunakan."
      : "Aktifkan integrasi WhatsApp Cloud API untuk mulai mengelola keuangan melalui chat."
    : isConnected
      ? "Asisten keuangan Monetra siap membantu mengelola keuangan Anda melalui WhatsApp."
      : "Catat transaksi, cek saldo, dan kelola anggaran lewat WhatsApp. Setiap perubahan tetap menunggu konfirmasi Anda.";

  return (
    <section
      aria-labelledby="whatsapp-heading"
      className="relative isolate mt-6 overflow-hidden rounded-3xl border border-emerald-300/50 bg-emerald-950 text-white shadow-sm"
    >
      <div aria-hidden="true" className="pointer-events-none absolute inset-0">
        <div className="absolute -left-20 -top-28 size-72 rounded-full border-8 border-emerald-300/10" />
        <div className="absolute -left-8 -top-16 size-48 rounded-full border border-emerald-300/15" />
        <div className="absolute -bottom-44 -left-24 size-80 rounded-full border-8 border-emerald-300/5" />
        <div className="absolute -bottom-48 -right-28 size-96 rounded-full border-8 border-emerald-300/5" />
        <div className="absolute -bottom-40 -right-20 size-72 rounded-full border border-emerald-300/15" />
      </div>

      <div className="relative z-10 grid grid-cols-1 items-center gap-6 p-5 sm:gap-7 sm:p-7 lg:grid-cols-12 lg:gap-x-8 lg:gap-y-6 lg:p-9">
        <div className="relative grid size-14 place-items-center justify-self-center rounded-full border-4 border-white/90 bg-emerald-500 text-white shadow-sm sm:size-24 lg:col-span-3 lg:size-32">
          <MessageCircle
            aria-hidden="true"
            className="size-9 sm:size-14 lg:size-20"
            strokeWidth={1.75}
          />
          <Phone
            aria-hidden="true"
            className="absolute size-4 sm:size-5 lg:size-7"
            strokeWidth={2.5}
          />
        </div>

        <div className="min-w-0 text-center lg:col-span-5 lg:col-start-4 lg:text-left">
          <div className="flex flex-wrap items-center justify-center gap-2.5 lg:justify-start">
            <h2
              className="text-lg font-semibold tracking-tight sm:text-2xl"
              id="whatsapp-heading"
            >
              {isConnected ? "WhatsApp terhubung" : "Hubungkan WhatsApp"}
            </h2>
            <span
              className={`inline-flex min-h-7 items-center gap-1.5 rounded-full border px-2.5 text-xs font-medium ${statusClassName}`}
            >
              <span
                aria-hidden="true"
                className={`size-1.5 rounded-full ${indicatorClassName}`}
              />
              {statusLabel}
            </span>
          </div>
          <p className="mt-2 max-w-2xl text-center text-sm leading-6 text-emerald-50/80 lg:text-left">
            {description}
          </p>
          <ul className="mx-auto mt-5 grid w-fit max-w-full gap-2.5 text-left text-sm text-emerald-50/85 lg:mx-0">
            <li className="flex items-center gap-2.5">
              <span className="grid size-5 shrink-0 place-items-center rounded-full bg-emerald-400/15 text-emerald-300">
                <Check aria-hidden="true" className="size-3.5" strokeWidth={3} />
              </span>
              Catat pemasukan dan pengeluaran
            </li>
            <li className="flex items-center gap-2.5">
              <span className="grid size-5 shrink-0 place-items-center rounded-full bg-emerald-400/15 text-emerald-300">
                <Check aria-hidden="true" className="size-3.5" strokeWidth={3} />
              </span>
              Cek saldo akun dan transaksi terbaru
            </li>
            <li className="flex items-center gap-2.5">
              <span className="grid size-5 shrink-0 place-items-center rounded-full bg-emerald-400/15 text-emerald-300">
                <Check aria-hidden="true" className="size-3.5" strokeWidth={3} />
              </span>
              Pantau dan kelola anggaran dengan konfirmasi
            </li>
          </ul>
        </div>

        <div className="flex min-w-0 flex-col gap-4 lg:col-span-4 lg:col-start-9">
          {connection ? (
            <>
              {!configured ? (
                <div
                  className="flex items-start gap-3 rounded-2xl border border-white/15 bg-black/20 p-4 text-sm text-emerald-50/80"
                  role="status"
                >
                  <Info
                    aria-hidden="true"
                    className="mt-0.5 size-4 shrink-0 text-emerald-300"
                  />
                  <span>
                    Integrasi server belum dikonfigurasi. Tambahkan kredensial
                    WhatsApp Cloud API, lalu deploy ulang.
                  </span>
                </div>
              ) : null}
              <div className="rounded-2xl border border-emerald-200/20 bg-white/5 p-4">
                <div className="flex items-center gap-3">
                  <span className="grid size-10 shrink-0 place-items-center rounded-full bg-emerald-400/15 text-emerald-300">
                    <Check
                      aria-hidden="true"
                      className="size-5"
                      strokeWidth={2.5}
                    />
                  </span>
                  <div className="min-w-0">
                    <p className="text-sm font-semibold">Nomor tertaut</p>
                    <p className="mt-1 text-xs text-emerald-50/75" role="status">
                      Berakhiran ...{connection.waIdSuffix}
                    </p>
                  </div>
                </div>
                <p className="mt-3 text-xs leading-5 text-emerald-50/70">
                  Menautkan nomor baru akan menggantikan nomor ini.
                </p>
              </div>
              <form action={removeAction} className="w-full">
                <Button
                  className="min-h-12 w-full justify-center gap-2"
                  disabled={removePending}
                  type="submit"
                  variant="destructive"
                >
                  <Unlink aria-hidden="true" className="size-4" />
                  {removePending ? "Melepas..." : "Lepas nomor"}
                </Button>
              </form>
            </>
          ) : configured ? (
            <>
              <form action={linkAction} className="w-full">
                <Button
                  className="h-auto min-h-14 w-full justify-between gap-3 rounded-2xl border border-emerald-200/25 bg-emerald-400 px-5 py-4 text-emerald-950 hover:bg-emerald-300 focus-visible:ring-emerald-200/70"
                  disabled={linkPending}
                  type="submit"
                >
                  <span className="inline-flex items-center gap-3 text-left">
                    <Link2 aria-hidden="true" className="size-5 shrink-0" />
                    {linkPending ? "Membuat kode..." : "Buat kode penautan"}
                  </span>
                  <ChevronRight
                    aria-hidden="true"
                    className="size-5 shrink-0"
                  />
                </Button>
              </form>
              <p className="flex items-start gap-2 text-xs leading-5 text-emerald-50/75">
                <Info
                  aria-hidden="true"
                  className="mt-0.5 size-4 shrink-0 text-emerald-300"
                />
                Kode berlaku 10 menit dan hanya bisa digunakan satu kali.
              </p>
              {linkState.message ? (
                <div
                  aria-live="polite"
                  className={`rounded-2xl border p-4 ${
                    linkState.success
                      ? "border-emerald-200/20 bg-emerald-400/10"
                      : "border-red-200/20 bg-red-400/10"
                  }`}
                  role={linkState.success ? "status" : "alert"}
                >
                  <p className="text-sm font-medium">{linkState.message}</p>
                  {linkState.pairingCode ? (
                    <>
                      <div className="mt-3 rounded-xl border border-white/10 bg-black/20 px-3 py-2">
                        <p className="text-xs font-medium text-emerald-50/70">
                          Kode penautan
                        </p>
                        <p className="mt-1 font-mono text-xl font-semibold tracking-wider text-white">
                          {linkState.pairingCode}
                        </p>
                      </div>
                      <p className="mt-3 text-xs leading-5 text-emerald-50/75">
                        Kirim{" "}
                        <span className="font-mono text-white">
                          HUBUNGKAN {linkState.pairingCode}
                        </span>{" "}
                        ke nomor WhatsApp bisnis dalam 10 menit. Kode ini hanya
                        ditampilkan satu kali.
                      </p>
                    </>
                  ) : null}
                </div>
              ) : null}
            </>
          ) : (
            <div
              className="flex items-start gap-3 rounded-2xl border border-white/15 bg-black/20 p-4"
              role="status"
            >
              <Info
                aria-hidden="true"
                className="mt-0.5 size-4 shrink-0 text-emerald-300"
              />
              <div>
                <p className="text-sm font-semibold">Integrasi belum aktif</p>
                <p className="mt-1 text-xs leading-5 text-emerald-50/75">
                  Tambahkan kredensial WhatsApp Cloud API ke environment server
                  dan deploy ulang untuk menautkan nomor.
                </p>
              </div>
            </div>
          )}

          {removeState.message ? (
            <p
              aria-live="polite"
              className={`rounded-xl border px-3 py-2 text-sm ${
                removeState.success
                  ? "border-emerald-200/20 bg-emerald-400/10 text-emerald-50"
                  : "border-red-200/20 bg-red-400/10 text-red-50"
              }`}
              role={removeState.success ? "status" : "alert"}
            >
              {removeState.message}
            </p>
          ) : null}
        </div>
      </div>
    </section>
  );
}
