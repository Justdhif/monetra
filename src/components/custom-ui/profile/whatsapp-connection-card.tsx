"use client";

import { useActionState } from "react";
import {
  createWhatsAppLinkCodeAction,
  removeWhatsAppConnectionAction,
  type WhatsAppActionState,
} from "@/app/(app)/actions";
import { Button } from "@/components/ui/button";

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
  return (
    <section
      aria-labelledby="whatsapp-heading"
      className="mt-6 rounded-2xl border border-border bg-surface p-5 sm:p-7"
    >
      <h2 className="text-lg font-semibold" id="whatsapp-heading">
        WhatsApp
      </h2>
      <p className="mb-5 mt-1 text-sm text-muted-foreground">
        Tautkan satu nomor WhatsApp untuk mencatat pemasukan dan pengeluaran
        dengan konfirmasi sebelum disimpan.
      </p>

      {!configured ? (
        <p className="rounded-xl border border-border bg-background p-4 text-sm">
          Integrasi belum dikonfigurasi. Tambahkan kredensial WhatsApp Cloud API
          ke environment server dan deploy ulang sebelum menautkan nomor.
        </p>
      ) : null}

      {connection ? (
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="text-sm" role="status">
              Terhubung ke nomor yang berakhiran ...{connection.waIdSuffix}.
            </p>
            <p className="mt-1 text-xs text-muted-foreground">
              Menghubungkan nomor baru akan mengganti nomor ini.
            </p>
          </div>
          <form action={removeAction}>
            <Button
              className="min-h-10"
              disabled={removePending}
              type="submit"
              variant="destructive"
            >
              {removePending ? "Melepas..." : "Lepas nomor"}
            </Button>
          </form>
        </div>
      ) : null}

      {configured ? (
        <form action={linkAction} className="mt-4">
          <Button className="min-h-10" disabled={linkPending} type="submit">
            {linkPending ? "Membuat kode..." : "Buat kode penautan"}
          </Button>
          {linkState.message ? (
            <div
              aria-live="polite"
              className="mt-4 rounded-xl border border-border bg-background p-4"
              role={linkState.success ? "status" : "alert"}
            >
              <p className="text-sm">{linkState.message}</p>
              {linkState.pairingCode ? (
                <>
                  <p className="mt-3 font-mono text-lg font-semibold tracking-wider">
                    {linkState.pairingCode}
                  </p>
                  <p className="mt-2 text-xs text-muted-foreground">
                    Kirim{" "}
                    <span className="font-mono">HUBUNGKAN {linkState.pairingCode}</span>{" "}
                    ke nomor WhatsApp bisnis dalam 10 menit. Kode ini hanya
                    ditampilkan satu kali.
                  </p>
                </>
              ) : null}
            </div>
          ) : null}
        </form>
      ) : null}

      {removeState.message ? (
        <p
          aria-live="polite"
          className="mt-3 text-sm"
          role={removeState.success ? "status" : "alert"}
        >
          {removeState.message}
        </p>
      ) : null}
    </section>
  );
}
