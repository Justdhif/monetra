"use client";

import { useEffect, useState, useSyncExternalStore } from "react";

type ServiceWorkerStatus = "checking" | "ready" | "failed";

const subscribeToServiceWorkerSupport = () => () => {};
const getServiceWorkerSupport = () => "serviceWorker" in navigator;
const getServerServiceWorkerSupport = () => true;

export function PwaRuntime() {
  const [isOnline, setIsOnline] = useState(true);
  const [serviceWorkerStatus, setServiceWorkerStatus] = useState<ServiceWorkerStatus>("checking");
  const serviceWorkerSupported = useSyncExternalStore(
    subscribeToServiceWorkerSupport,
    getServiceWorkerSupport,
    getServerServiceWorkerSupport,
  );

  useEffect(() => {
    let active = true;
    const updateOnlineStatus = () => setIsOnline(navigator.onLine);

    updateOnlineStatus();
    window.addEventListener("online", updateOnlineStatus);
    window.addEventListener("offline", updateOnlineStatus);

    if ("serviceWorker" in navigator) {
      if (process.env.NODE_ENV !== "production") {
        navigator.serviceWorker
          .getRegistrations()
          .then((registrations) =>
            Promise.all(
              registrations.map((registration) => registration.unregister()),
            ),
          )
          .then(() => {
            if (active) {
              setServiceWorkerStatus("ready");
            }
          })
          .catch(() => undefined);

        if ("caches" in window) {
          caches
            .keys()
            .then((keys) =>
              Promise.all(
                keys
                  .filter((key) => key.startsWith("monetra-"))
                  .map((key) => caches.delete(key)),
              ),
            )
            .catch(() => undefined);
        }
      } else {
        navigator.serviceWorker
          .register("/service-worker.js", { scope: "/" })
          .then(() => {
            if (active) {
              setServiceWorkerStatus("ready");
            }
          })
          .catch((error: unknown) => {
            console.error("Service worker registration failed.", error);
            if (active) {
              setServiceWorkerStatus("failed");
            }
          });
      }
    }

    return () => {
      active = false;
      window.removeEventListener("online", updateOnlineStatus);
      window.removeEventListener("offline", updateOnlineStatus);
    };
  }, []);

  const message = !isOnline
    ? "You are offline. Only the app shell and static assets are available."
    : !serviceWorkerSupported
      ? "Offline support is not available in this browser."
      : serviceWorkerStatus === "failed"
        ? "Offline support could not be started."
        : null;

  if (!message) {
    return null;
  }

  return (
    <div
      aria-live="polite"
      className="fixed inset-x-4 bottom-4 z-50 mx-auto w-fit max-w-xl rounded-lg border border-border bg-card px-4 py-3 text-sm text-card-foreground shadow-lg"
      role="status"
    >
      {message}
    </div>
  );
}
