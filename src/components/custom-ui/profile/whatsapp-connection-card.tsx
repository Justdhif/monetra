"use client";

import { useActionState } from "react";
import {
  createWhatsAppLinkCodeAction,
  removeWhatsAppConnectionAction,
  type WhatsAppActionState,
} from "@/app/(app)/actions";
import { Button } from "@/components/ui/button";
import { MessageCircle } from "lucide-react";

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
  const connectionLabel = connection
    ? "Terhubung"
    : configured
      ? "Siap ditautkan"
      : "Belum tersedia";
  const connectionClassName = connection
    ? "bg-primary-muted text-primary"
    : "border border-border bg-background text-muted-foreground";
  const indicatorClassName = connection
    ? "bg-primary"
    : "bg-muted-foreground";

  return (
    <section
      aria-labelledby="whatsapp-heading"
      className="mt-6 overflow-hidden rounded-2xl border border-border bg-surface"
    >
      <div className="grid lg:grid-cols-3">
        <div className="flex flex-col justify-center gap-4 p-5 sm:p-7 lg:col-span-2">
          <div className="flex items-start gap-4">
            <div className="grid size-12 shrink-0 place-items-center rounded-xl bg-primary-muted text-primary">
              <MessageCircle aria-hidden="true" className="size-5" />
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-lg font-semibold" id="whatsapp-heading">
                  WhatsApp
                </h2>
                <span
                  className={`inline-flex min-h-7 items-center gap-1.5 rounded-full px-2.5 text-xs font-medium ${connectionClassName}`}
                >
                  <span
                    aria-hidden="true"
                    className={`size-1.5 rounded-full ${indicatorClassName}`}
                  />
                  {connectionLabel}
                </span>
              </div>
              <p className="mt-2 max-w-2xl text-sm leading-6 text-muted-foreground">
                Catat pemasukan dan pengeluaran lewat chat, lalu konfirmasi
                sebelum transaksi disimpan.
              </p>
            </div>
          </div>
        </div>

        <div className="flex flex-col justify-center gap-4 border-t border-border bg-background/60 p-5 sm:p-7 lg:col-span-1 lg:border-l lg:border-t-0">
          {!configured ? (
            <div>
              <p className="text-sm font-semibold">
                Integrasi belum dikonfigurasi
              </p>
              <p className="mt-1 text-sm leading-6 text-muted-foreground">
                Tambahkan kredensial WhatsApp Cloud API ke environment server,
                lalu deploy ulang sebelum menautkan nomor.
              </p>
            </div>
          ) : null}

          {connection ? (
            <>
              <div>
                <p className="text-xs font-medium uppercase tracking-[0.12em] text-muted-foreground">
                  Nomor tertaut
                </p>
                <p className="mt-1 text-sm font-semibold" role="status">
                  Terhubung ke nomor yang berakhiran ...{connection.waIdSuffix}.
                </p>
                <p className="mt-1 text-xs leading-5 text-muted-foreground">
                  Menautkan nomor baru akan menggantikan nomor ini.
                </p>
              </div>
              <form action={removeAction} className="w-full">
                <Button
                  className="min-h-11 w-full"
                  disabled={removePending}
                  type="submit"
                  variant="destructive"
                >
                  {removePending ? "Melepas..." : "Lepas nomor"}
                </Button>
              </form>
            </>
          ) : configured ? (
            <>
              <div>
                <p className="text-sm font-semibold">
                  Buat kode untuk menautkan nomor
                </p>
                <p className="mt-1 text-xs leading-5 text-muted-foreground">
                  Kode penautan berlaku selama 10 menit.
                </p>
              </div>
              <form action={linkAction} className="w-full">
                <Button
                  className="min-h-11 w-full"
                  disabled={linkPending}
                  type="submit"
                >
                  {linkPending ? "Membuat kode..." : "Buat kode penautan"}
                </Button>
              </form>
            </>
          ) : null}

          {linkState.message ? (
            <div
              aria-live="polite"
              className="rounded-xl border border-border bg-surface p-4"
              role={linkState.success ? "status" : "alert"}
            >
              <p className="text-sm">{linkState.message}</p>
              {linkState.pairingCode ? (
                <>
                  <div className="mt-3 rounded-lg bg-primary-muted px-3 py-2">
                    <p className="text-xs font-medium text-muted-foreground">
                      Kode penautan
                    </p>
                    <p className="mt-1 font-mono text-lg font-semibold tracking-wider text-foreground">
                      {linkState.pairingCode}
                    </p>
                  </div>
                  <p className="mt-3 text-xs leading-5 text-muted-foreground">
                    Kirim{" "}
                    <span className="font-mono">
                      HUBUNGKAN {linkState.pairingCode}
                    </span>{" "}
                    ke nomor WhatsApp bisnis dalam 10 menit. Kode ini hanya
                    ditampilkan satu kali.
                  </p>
                </>
              ) : null}
            </div>
          ) : null}

          {removeState.message ? (
            <p
              aria-live="polite"
              className="rounded-lg border border-border bg-surface px-3 py-2 text-sm"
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
