import type { MetadataRoute } from "next";

const base = process.env.NEXT_PUBLIC_BASE_PATH?.trim().replace(/\/$/, "") || "";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "燃记 AI · FitLog",
    short_name: "燃记",
    description: "饮食训练助手",
    start_url: `${base}/`,
    scope: `${base}/`,
    display: "standalone",
    background_color: "#FFF4EA",
    theme_color: "#FF6A12",
    icons: [
      { src: `${base}/brand/icon-192.png`, sizes: "192x192", type: "image/png" },
      { src: `${base}/brand/icon-512.png`, sizes: "512x512", type: "image/png" },
      { src: `${base}/brand/icon-maskable-512.png`, sizes: "512x512", type: "image/png", purpose: "maskable" }
    ]
  };
}
