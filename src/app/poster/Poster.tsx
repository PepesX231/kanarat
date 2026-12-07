"use client";

import Link from "next/link";
import QRCode from "qrcode";
import { useEffect, useState } from "react";
import { Card, FerryArt, Mascot, SubjectArt } from "@/components/art";

const FEATURES: { text: string; color: string }[] = [
  { text: "ตารางเรียนทุกห้อง ตอนนี้คาบอะไร", color: "#FFE7A3" },
  { text: "ฝนจะตกไหม ฝุ่นเท่าไหร่ เรือวิ่งไหม", color: "#CFE3FF" },
  { text: "หาครู หาห้องว่าง แผนที่ 3D", color: "#C9F1D0" },
  { text: "เพลงฟรีไม่มีโฆษณา + บทเรียน ม.1–6", color: "#FFC9D4" },
];

export default function Poster() {
  const [url, setUrl] = useState("");
  const [svg, setSvg] = useState("");

  useEffect(() => {
    const u = window.location.origin;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- ที่อยู่เว็บรู้ได้เฉพาะในเบราว์เซอร์
    setUrl(u);
    QRCode.toString(u, { type: "svg", margin: 0, errorCorrectionLevel: "M", color: { dark: "#000000", light: "#ffffff" } }).then(setSvg);
  }, []);

  return (
    <div className="min-h-dvh bg-neutral-200 py-6 print:bg-white print:py-0">
      <style>{`@page{size:A4;margin:0}@media print{html,body{background:#fff}}`}</style>
      <div className="mx-auto mb-4 flex max-w-[210mm] items-center justify-between gap-3 px-3 print:hidden">
        <Link href="/" className="rounded-full border-[3px] border-black bg-white px-4 py-1.5 text-sm font-semibold">← กลับ</Link>
        <span className="text-sm text-black/60">ตอนพิมพ์ เลือกกระดาษ A4 และเปิด &quot;กราฟิกพื้นหลัง&quot;</span>
        <button onClick={() => window.print()} className="rounded-full border-[3px] border-black bg-black px-4 py-1.5 text-sm font-semibold text-white">
          พิมพ์
        </button>
      </div>

      <div
        className="relative mx-auto flex h-[297mm] w-[210mm] flex-col overflow-hidden bg-[#fff8ec] px-[14mm] py-[12mm] shadow-xl print:shadow-none"
        style={{ printColorAdjust: "exact", WebkitPrintColorAdjust: "exact" }}
      >
        <div className="absolute -right-10 -top-10 h-56 w-56 rounded-full border-[3px] border-black bg-[#FFD84D]" />
        <div className="absolute -bottom-16 -left-12 h-64 w-64 rounded-full border-[3px] border-black bg-[#8EC5FF]" />

        <div className="relative">
          <span className="inline-block -rotate-2 rounded-full border-[3px] border-black bg-white px-4 py-1 text-lg font-semibold">
            เว็บของนักเรียน ทำเพื่อเพื่อน ๆ
          </span>
          <h1 className="mt-4 font-hand text-[72pt] leading-[1]">
            คณะราษฎร์
            <br />
            วันนี้
          </h1>
        </div>

        <div className="relative mt-8 grid grid-cols-[1fr_auto] items-end gap-6">
          <div className="space-y-3">
            {FEATURES.map((f) => (
              <div key={f.text} className="rounded-2xl border-[3px] border-black px-4 py-2.5 text-[15pt] font-semibold shadow-[4px_4px_0_#000]" style={{ background: f.color }}>
                {f.text}
              </div>
            ))}
          </div>
          <Mascot pose="point" gear={["phones"]} className="h-[78mm] w-[78mm] -mr-4" />
        </div>

        <div className="relative mt-auto flex items-end gap-6">
          <Card className="p-4">
            <div className="h-[78mm] w-[78mm]" dangerouslySetInnerHTML={{ __html: svg }} />
          </Card>
          <div className="pb-2">
            <p className="font-hand text-[30pt] leading-tight">สแกนเลย!</p>
            <p className="mt-1 text-[13pt]">กดแชร์ → &quot;เพิ่มลงหน้าจอโฮม&quot; ใช้ได้เหมือนแอป</p>
            <p className="mt-3 break-all text-[12pt] font-semibold">{url.replace(/^https?:\/\//, "")}</p>
            <div className="mt-3 flex gap-2">
              <div className="h-12 w-12"><svg viewBox="0 0 100 100"><SubjectArt k="math" /></svg></div>
              <div className="h-12 w-12"><svg viewBox="0 0 100 100"><FerryArt color="#fff" /></svg></div>
            </div>
          </div>
        </div>

        <p className="relative mt-5 text-center text-[10pt] text-black/60">
          โปรเจกต์ของนักเรียน ไม่ใช่เว็บทางการของโรงเรียน · ไม่มีโฆษณา
        </p>
      </div>
    </div>
  );
}
