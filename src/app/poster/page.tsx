import type { Metadata } from "next";
import Poster from "./Poster";

export const metadata: Metadata = { title: "โปสเตอร์ QR · คณะราษฎร์วันนี้", robots: { index: false } };

export default function PosterPage() {
  return <Poster />;
}
