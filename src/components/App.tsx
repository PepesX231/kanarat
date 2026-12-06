"use client";

import { useEffect, useState } from "react";
import { bangkokNow, findClass, TIMETABLE } from "@/lib/timetable";
import AirCard from "./AirCard";
import ChatView from "./ChatView";
import ClassPicker from "./ClassPicker";
import CrowdView from "./CrowdView";
import FerryCard from "./FerryCard";
import FreeRooms from "./FreeRooms";
import NowCard from "./NowCard";
import TeacherFinder from "./TeacherFinder";
import WeatherCard from "./WeatherCard";
import WeekView from "./WeekView";

type Tab = "me" | "map" | "chat" | "teacher" | "rooms";
const CLASS_KEY = "kanarat-class";

export default function App() {
  const [mounted, setMounted] = useState(false);
  const [classId, setClassId] = useState<string | null>(null);
  const [picking, setPicking] = useState(false);
  const [tab, setTab] = useState<Tab>("me");
  // เวลาจริงอ่านหลังเปิดหน้าเท่านั้น (ตอน build ไม่มี "ตอนนี้")
  const [now, setNow] = useState({ dayIndex: 0, minutes: 0 });

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- อ่านห้องที่เลือกไว้และเวลาจากเครื่องนี้หลังเปิดหน้า
    setClassId(localStorage.getItem(CLASS_KEY));
    setNow(bangkokNow());
    setMounted(true);
    const t = setInterval(() => setNow(bangkokNow()), 30_000);
    return () => clearInterval(t);
  }, []);

  const choose = (id: string) => {
    localStorage.setItem(CLASS_KEY, id);
    setClassId(id);
    setPicking(false);
  };

  const cls = findClass(classId);
  const updated = TIMETABLE.source?.checkedAt ?? TIMETABLE.generatedAt;

  return (
    <div className="mx-auto flex min-h-screen w-full max-w-md flex-col pb-20">
      <header className="sticky top-0 z-10 flex items-center justify-between bg-blue-900 px-4 py-3 text-white">
        <div>
          <p className="text-lg font-bold leading-tight">คณะราษฎร์วันนี้</p>
          <p className="text-xs text-blue-200">ตารางเรียน · ฝน · ฝุ่น · คนแน่น · แชท</p>
        </div>
        {cls && (
          <button
            onClick={() => setPicking(true)}
            className="rounded-full bg-white/15 px-3 py-1 text-sm font-semibold"
            aria-label="เปลี่ยนห้อง"
          >
            ม.{cls.id} ▾
          </button>
        )}
      </header>

      <main className="flex flex-col gap-4 p-4">
        {!mounted ? (
          <p className="p-8 text-center text-slate-500">กำลังโหลด…</p>
        ) : tab === "me" && (!cls || picking) ? (
          <ClassPicker current={cls?.id ?? null} onPick={choose} onCancel={cls ? () => setPicking(false) : undefined} />
        ) : tab === "me" && cls ? (
          <>
            <NowCard cls={cls} now={now} />
            <WeatherCard cls={cls} now={now} />
            <AirCard cls={cls} now={now} />
            <FerryCard />
            <WeekView cls={cls} now={now} />
          </>
        ) : tab === "map" ? (
          <CrowdView cls={cls} now={now} />
        ) : tab === "chat" ? (
          <ChatView />
        ) : tab === "teacher" ? (
          <TeacherFinder now={now} />
        ) : (
          <FreeRooms now={now} />
        )}
      </main>

      <footer className="px-4 pb-4 text-center text-[11px] leading-relaxed text-slate-400">
        โปรเจกต์ของนักเรียน ไม่ใช่เว็บทางการของโรงเรียน
        <br />
        ตารางเรียนอ่านอัตโนมัติจากไฟล์บนเว็บโรงเรียน · ตรวจล่าสุด{" "}
        {new Date(updated).toLocaleDateString("th-TH", { day: "numeric", month: "short", timeZone: "Asia/Bangkok" })}
        {TIMETABLE.source?.fileName && <> · {TIMETABLE.source.fileName}</>}
      </footer>

      <nav className="fixed inset-x-0 bottom-0 z-10 mx-auto flex max-w-md border-t border-slate-200 bg-white">
        {(
          [
            ["me", "📅", "ห้องฉัน"],
            ["map", "🗺️", "แผนที่ 3D"],
            ["chat", "💬", "แชท"],
            ["teacher", "🔎", "หาครู"],
            ["rooms", "🚪", "ห้องว่าง"],
          ] as const
        ).map(([key, icon, label]) => (
          <button
            key={key}
            onClick={() => setTab(key)}
            className={`flex flex-1 flex-col items-center py-2 text-xs font-semibold ${
              tab === key ? "text-blue-900" : "text-slate-400"
            }`}
          >
            <span className="text-lg leading-none">{icon}</span>
            {label}
          </button>
        ))}
      </nav>
    </div>
  );
}
