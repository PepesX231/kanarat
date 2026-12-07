import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "คณะราษฎร์วันนี้",
    short_name: "คณะราษฎร์",
    description: "ตารางเรียน ฝน ฝุ่น เรือ แผนที่ แชท เพลง และบทเรียน (โปรเจกต์ของนักเรียน ไม่ใช่เว็บทางการของโรงเรียน)",
    start_url: "/",
    scope: "/",
    display: "standalone",
    orientation: "portrait",
    background_color: "#fff8ec",
    theme_color: "#fff8ec",
    lang: "th",
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icons/maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
