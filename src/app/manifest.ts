import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "LinkForge — Open-source link-in-bio builder",
    short_name: "LinkForge",
    description:
      "One link. Every platform. Zero lock-in. Privacy-first link-in-bio builder you can self-host anywhere.",
    start_url: "/",
    display: "standalone",
    background_color: "#050508",
    theme_color: "#8b5cf6",
    icons: [
      {
        src: "/logo-mark.svg",
        sizes: "any",
        type: "image/svg+xml",
        purpose: "any",
      },
    ],
  };
}
