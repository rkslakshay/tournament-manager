import type { MetadataRoute } from "next";

/** Lets phones put Podium on the home screen with its own icon. */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Podium",
    short_name: "Podium",
    description: "Design and run any tournament.",
    start_url: "/",
    display: "browser",
    background_color: "#0d1628",
    theme_color: "#0d1628",
    icons: [
      { src: "/brand/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/brand/icon-512.png", sizes: "512x512", type: "image/png" },
      {
        src: "/brand/icon-maskable-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "maskable",
      },
    ],
  };
}
