import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "PixelSquire",
    short_name: "PixelSquire",
    description: "Hedeflerini yaz, her gün işaretle. Şövalyen takip etsin.",
    start_url: "/",
    display: "standalone",
    background_color: "#241811", // --wood-900, gerçek sayfa arka planıyla aynı
    theme_color: "#e0a458", // altın/candlelight
    icons: [
      {
        src: "/icon-192.png",
        sizes: "192x192",
        type: "image/png",
      },
      {
        src: "/icon-512.png",
        sizes: "512x512",
        type: "image/png",
      },
    ],
  };
}
