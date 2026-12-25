"use client";

import { useEffect, useState } from "react";
import { Download, Smartphone } from "lucide-react";
import { Button } from "@/components/ui/button";

interface MonetraInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{
    outcome: "accepted" | "dismissed";
    platform: string;
  }>;
}

declare global {
  interface WindowEventMap {
    beforeinstallprompt: MonetraInstallPromptEvent;
  }
}

function isIosDevice() {
  return (
    /iPad|iPhone|iPod/.test(navigator.userAgent) ||
    (navigator.userAgent.includes("Macintosh") && navigator.maxTouchPoints > 1)
  );
}

export function InstallAppButton() {
  const [installPrompt, setInstallPrompt] =
    useState<MonetraInstallPromptEvent | null>(null);
  const [isInstalled, setIsInstalled] = useState(false);
  const [isInstalling, setIsInstalling] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  useEffect(() => {
    const standaloneQuery = window.matchMedia("(display-mode: standalone)");
    const updateInstalledState = () => {
      setIsInstalled(standaloneQuery.matches);
    };
    const handleBeforeInstallPrompt = (
      event: MonetraInstallPromptEvent,
    ) => {
      event.preventDefault();
      setInstallPrompt(event);
    };
    const handleAppInstalled = () => {
      setIsInstalled(true);
      setInstallPrompt(null);
      setMessage("Monetra sudah terpasang di perangkat ini.");
    };

    updateInstalledState();
    standaloneQuery.addEventListener("change", updateInstalledState);
    window.addEventListener(
      "beforeinstallprompt",
      handleBeforeInstallPrompt,
    );
    window.addEventListener("appinstalled", handleAppInstalled);

    return () => {
      standaloneQuery.removeEventListener("change", updateInstalledState);
      window.removeEventListener(
        "beforeinstallprompt",
        handleBeforeInstallPrompt,
      );
      window.removeEventListener("appinstalled", handleAppInstalled);
    };
  }, []);

  async function handleInstall() {
    setMessage(null);

    if (isInstalled) {
      setMessage("Monetra sudah terpasang di perangkat ini.");
      return;
    }

    if (!installPrompt) {
      setMessage(
        isIosDevice()
          ? "Di Safari, ketuk Bagikan lalu pilih Tambahkan ke Layar Utama."
          : "Buka menu browser, lalu pilih Install app atau Tambahkan ke layar utama.",
      );
      return;
    }

    setIsInstalling(true);

    try {
      await installPrompt.prompt();
      const choice = await installPrompt.userChoice;

      setMessage(
        choice.outcome === "accepted"
          ? "Monetra sedang dipasang di perangkat ini."
          : "Pemasangan belum dilakukan. Anda bisa mencoba lagi dari menu browser.",
      );
      setInstallPrompt(null);
    } catch (error) {
      console.error("Unable to show the PWA install prompt.", error);
      setMessage(
        "Prompt pemasangan tidak dapat dibuka. Coba pasang melalui menu browser.",
      );
      setInstallPrompt(null);
    } finally {
      setIsInstalling(false);
    }
  }

  return (
    <div className="flex flex-col items-start gap-2">
      <Button
        aria-describedby={message ? "install-app-message" : undefined}
        className="min-h-11 gap-2 rounded-xl px-5 text-sm"
        disabled={isInstalled || isInstalling}
        onClick={handleInstall}
        size="lg"
        type="button"
      >
        {isInstalled ? (
          <Smartphone aria-hidden="true" className="size-4" />
        ) : (
          <Download aria-hidden="true" className="size-4" />
        )}
        {isInstalled
          ? "Aplikasi sudah terpasang"
          : isInstalling
            ? "Menyiapkan pemasangan..."
            : "Pasang aplikasi"}
      </Button>
      {message ? (
        <p
          aria-live="polite"
          className="max-w-sm text-sm leading-6 text-muted-foreground"
          id="install-app-message"
        >
          {message}
        </p>
      ) : null}
    </div>
  );
}
