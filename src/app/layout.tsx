import type { Metadata, Viewport } from "next";
import { IBM_Plex_Sans_Thai, Prompt } from "next/font/google";
import { InkDefs } from "@/components/ink";
import InstallApp from "@/components/InstallApp";
import { preload } from "react-dom";
import "./globals.css";

const body = IBM_Plex_Sans_Thai({
  variable: "--font-plex",
  subsets: ["thai", "latin"],
  weight: ["400", "500", "600", "700"],
});

const display = Prompt({
  variable: "--font-display",
  subsets: ["thai", "latin"],
  weight: ["500", "600", "700"],
});

// ที่อยู่เว็บจริง ใช้ทำลิงก์รูปตอนแชร์: ตั้งเองได้ ไม่งั้นใช้ค่าที่ Netlify/Vercel ใส่ให้ตอน build
const vercel = process.env.VERCEL_PROJECT_PRODUCTION_URL;
const site = process.env.NEXT_PUBLIC_SITE_URL || process.env.URL || (vercel ? "https://" + vercel : undefined);
const desc =
  "ตารางเรียนทุกห้อง ฝน ฝุ่น เรือข้ามฟาก แผนที่ 3D แชท เพลงฟรี และบทเรียน ม.1–6 (โปรเจกต์ของนักเรียน ไม่ใช่เว็บทางการของโรงเรียน)";

export const metadata: Metadata = {
  ...(site ? { metadataBase: new URL(site) } : {}),
  title: "คณะราษฎร์วันนี้",
  applicationName: "คณะราษฎร์วันนี้",
  appleWebApp: { capable: true, title: "คณะราษฎร์", statusBarStyle: "default" },
  openGraph: {
    type: "website",
    locale: "th_TH",
    title: "คณะราษฎร์วันนี้",
    description: desc,
    images: [{ url: "/og.png", width: 1200, height: 630, alt: "คณะราษฎร์วันนี้ เว็บของนักเรียน" }],
  },
  twitter: { card: "summary_large_image", title: "คณะราษฎร์วันนี้", description: desc, images: ["/og.png"] },
  description: desc,
};

export const viewport: Viewport = {
  themeColor: "#EDF2DF",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  // โลโก้ K ในหน้าเปิดเว็บต้องมาทันที
  preload("/brand/k-logo.webp", { as: "image", fetchPriority: "high" });
  return (
    <html lang="th" data-badge={process.env.NETLIFY ? "" : undefined} className={`${body.variable} ${display.variable} h-full antialiased`}>
      <body className="min-h-full bg-[#EDF2DF] text-black">
        <script
          // เก็บคำขอติดตั้งไว้ก่อน React โหลดเสร็จ ไม่งั้นอาจพลาด
          dangerouslySetInnerHTML={{ __html: "addEventListener(\"beforeinstallprompt\",function(e){e.preventDefault();window.__bip=e})" }}
        />
        <InkDefs />
        {children}
        <InstallApp />
      </body>
    </html>
  );
}
