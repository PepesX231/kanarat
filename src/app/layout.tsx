import type { Metadata, Viewport } from "next";
import { Noto_Sans_Thai } from "next/font/google";
import "./globals.css";

const thai = Noto_Sans_Thai({
  variable: "--font-thai",
  subsets: ["thai", "latin"],
  weight: ["400", "500", "600", "700"],
});

export const metadata: Metadata = {
  title: "ห้องเราส่งอะไร — โปรเจกต์นักเรียนคณะราษฎร์ฯ",
  description: "การบ้าน วันสอบ และสถานะเรือข้ามฟาก ที่เพื่อนในห้องช่วยกันอัปเดต (โปรเจกต์ของนักเรียน ไม่ใช่เว็บทางการของโรงเรียน)",
};

export const viewport: Viewport = {
  themeColor: "#1e3a8a",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="th" className={`${thai.variable} h-full antialiased`}>
      <body className="min-h-full bg-slate-50 text-slate-900">{children}</body>
    </html>
  );
}
