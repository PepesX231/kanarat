import type { Metadata } from "next";
import Link from "next/link";
import { Backdrop, Card, Mascot } from "@/components/art";

export const metadata: Metadata = { title: "ความเป็นส่วนตัว · คณะราษฎร์วันนี้" };

const SECTIONS: { title: string; color: string; items: string[] }[] = [
  {
    title: "เก็บไว้ในเครื่องของคุณเท่านั้น",
    color: "#C9F1D0",
    items: [
      "ห้องเรียนที่เลือก (ใช้เปิดตารางห้องคุณทุกครั้ง)",
      "คะแนนสูงสุดของแบบทดสอบในแท็บเรียน",
      "ว่าเห็นหน้าเปิดไปแล้วหรือยัง",
      "ลบได้เองทุกเมื่อ: ล้างข้อมูลเว็บไซต์ในเบราว์เซอร์",
    ],
  },
  {
    title: "เก็บบนเซิร์ฟเวอร์ (เฉพาะตอนล็อกอิน)",
    color: "#FFE7A3",
    items: [
      "ล็อกอินด้วย Google ได้เฉพาะอีเมล @kanarat.ac.th",
      "ชื่อจากบัญชี Google จะแสดงคู่กับข้อความแชทที่คุณส่ง",
      "ข้อความแชท (ไม่เกิน 500 ตัวอักษร) และห้องแชทที่คุณอยู่",
      "รายงานเรือข้ามฟาก: เพื่อนเห็นแค่สถานะกับโน้ต ไม่เห็นว่าใครรายงาน",
      "การกดรายงานข้อความไม่เหมาะสม เพื่อให้ผู้ดูแลซ่อนข้อความนั้น",
    ],
  },
  {
    title: "ไม่เก็บ",
    color: "#FFC9D4",
    items: [
      "ไม่มีโฆษณา ไม่มีตัวติดตาม ไม่ขายข้อมูล",
      "ไม่เก็บรหัสผ่าน (Google เป็นคนจัดการล็อกอิน)",
      "ไม่ดูตำแหน่ง GPS ของคุณ",
    ],
  },
  {
    title: "ดึงข้อมูลจากที่อื่น",
    color: "#CFE3FF",
    items: [
      "เพลง: เล่นตรงจาก Internet Archive (archive.org) ซึ่งจะเห็นที่อยู่ IP ของคุณตอนเล่น",
      "ฝน: Open-Meteo · ฝุ่น PM2.5: Air4Thai (เซิร์ฟเวอร์ของเราไปดึงให้ ไม่ส่งข้อมูลของคุณ)",
    ],
  },
];

export default function PrivacyPage() {
  return (
    <div className="relative min-h-dvh px-4 pb-16 pt-8">
      <Backdrop />
      <div className="relative mx-auto max-w-xl space-y-5">
        <Link href="/" className="inline-block rounded-full border-[3px] border-black bg-white px-4 py-1.5 text-sm font-semibold shadow-[3px_3px_0_#000]">
          ← กลับหน้าแรก
        </Link>
        <Card color="#FF8A65" className="flex items-center gap-3 p-5">
          <Mascot pose="hold" gear={["glasses"]} className="h-28 w-28 shrink-0" />
          <div>
            <h1 className="font-hand whitespace-nowrap text-[28px] leading-tight">ความเป็นส่วนตัว</h1>
            <p className="mt-1 text-sm">เว็บนี้เก็บข้อมูลอะไรบ้าง อ่านจบใน 1 นาที</p>
          </div>
        </Card>

        {SECTIONS.map((s) => (
          <Card key={s.title} color={s.color} className="p-5">
            <h2 className="text-lg font-bold">{s.title}</h2>
            <ul className="mt-2 space-y-1.5 text-[15px] leading-relaxed">
              {s.items.map((i) => (
                <li key={i} className="flex gap-2">
                  <span aria-hidden>•</span>
                  <span>{i}</span>
                </li>
              ))}
            </ul>
          </Card>
        ))}

        <Card className="p-5">
          <h2 className="text-lg font-bold">อยากให้ลบข้อมูล</h2>
          <p className="mt-2 text-[15px] leading-relaxed">
            บอกผู้ทำเว็บได้เลย หรือเปิดเรื่องที่{" "}
            <a className="underline" href="https://github.com/PepesX231/kanarat/issues" target="_blank" rel="noreferrer">
              หน้า GitHub ของโปรเจกต์
            </a>{" "}
            (อย่าใส่ข้อมูลส่วนตัวในนั้น บอกแค่ว่าอยากให้ติดต่อกลับ) เราจะลบข้อความแชทและรายงานของคุณให้
          </p>
        </Card>

        <p className="text-center text-xs text-black/50">
          โปรเจกต์ของนักเรียน ไม่ใช่เว็บทางการของโรงเรียน · ปรับปรุงล่าสุด ธันวาคม 2569
        </p>
      </div>
    </div>
  );
}
