import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: "Monetra — Personal Finance",
    short_name: "Monetra",
    description: "A calm personal finance workspace.",
    start_url: "/",
    scope: "/",
    display: "standalone",
    background_color: "#101312",
    theme_color: "#101312",
    icons: [
      {
        src: "/icons/monetra-icon-192.png",
        sizes: "192x192",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "/icons/monetra-icon-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "/icons/monetra-icon-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "maskable",
      },
    ],
  };
}
