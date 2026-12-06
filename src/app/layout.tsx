import type { Metadata, Viewport } from "next";
import { IBM_Plex_Sans_Thai, Itim } from "next/font/google";
import { InkDefs } from "@/components/ink";
import "./globals.css";

const body = IBM_Plex_Sans_Thai({
  variable: "--font-plex",
  subsets: ["thai", "latin"],
  weight: ["400", "500", "600", "700"],
});

const hand = Itim({
  variable: "--font-itim",
  subsets: ["thai", "latin"],
  weight: "400",
});

export const metadata: Metadata = {
  title: "คณะราษฎร์วันนี้",
  description:
    "ตารางเรียนทุกห้อง ฝน ฝุ่น เรือข้ามฟาก แผนที่ 3D คนแน่น แชท และเพลงฟรีไม่มีโฆษณา (โปรเจกต์ของนักเรียน ไม่ใช่เว็บทางการของโรงเรียน)",
};

export const viewport: Viewport = {
  themeColor: "#ffffff",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="th" className={`${body.variable} ${hand.variable} h-full antialiased`}>
      <body className="min-h-full bg-white text-black">
        <InkDefs />
        {children}
      </body>
    </html>
  );
}
