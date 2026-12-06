import type { Metadata, Viewport } from "next";
import { Noto_Sans_Thai } from "next/font/google";
import "./globals.css";

const thai = Noto_Sans_Thai({
  variable: "--font-thai",
  subsets: ["thai", "latin"],
  weight: ["400", "500", "600", "700"],
});

export const metadata: Metadata = {
  title: "คณะราษฎร์วันนี้ — ตารางเรียนทุกห้อง ฝุ่น เรือข้ามฟาก",
  description: "ตารางเรียนทุกห้องที่อัปเดตเองจากไฟล์บนเว็บโรงเรียน หาครู ห้องว่าง ค่าฝุ่น PM2.5 และสถานะเรือข้ามฟาก (โปรเจกต์ของนักเรียน ไม่ใช่เว็บทางการของโรงเรียน)",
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
