"use client";

import Link from "next/link";
import { OPEN_INSTALL } from "./InstallApp";
import { useEffect, useRef, useState } from "react";
import { bangkokNow, findClass, TIMETABLE } from "@/lib/timetable";
import ChatView from "./ChatView";
import ClassPicker from "./ClassPicker";
import CrowdView from "./CrowdView";
import FindView from "./FindView";
import LearnView from "./LearnView";
import { NavIcon, type NavIconName } from "./ink";
import MusicView, { usePlayer } from "./MusicView";
import TodayView from "./TodayView";
import WaterScene from "./WaterScene";

type Tab = "me" | "map" | "learn" | "music" | "chat" | "find";
const CLASS_KEY = "kanarat-class";
const SPLASH_KEY = "kanarat-splash";

const TABS: [Tab, NavIconName, string][] = [
  ["me", "today", "วันนี้"],
  ["map", "map", "แผนที่"],
  ["learn", "learn", "เรียน"],
  ["music", "music", "เพลง"],
  ["chat", "chat", "แชท"],
  ["find", "find", "หา"],
];

export default function App() {
  const [mounted, setMounted] = useState(false);
  const [splash, setSplash] = useState(true);
  const [classId, setClassId] = useState<string | null>(null);
  const [picking, setPicking] = useState(false);
  const [tab, setTab] = useState<Tab>("me");
  // เวลาจริงอ่านหลังเปิดหน้าเท่านั้น (ตอน build ไม่มี "ตอนนี้")
  const [now, setNow] = useState({ dayIndex: 0, minutes: 0 });
  const music = usePlayer();
  const splashSeen = useRef<boolean | null>(null);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- อ่านห้องที่เลือกไว้และเวลาจากเครื่องนี้หลังเปิดหน้า
    setClassId(localStorage.getItem(CLASS_KEY));
    setNow(bangkokNow());
    setMounted(true);
    // หน้าโหลดใต้น้ำ: โชว์ครั้งแรกของการเปิดเว็บ แล้วข้ามไป
    splashSeen.current ??= sessionStorage.getItem(SPLASH_KEY) === "1";
    sessionStorage.setItem(SPLASH_KEY, "1");
    const s = setTimeout(() => setSplash(false), splashSeen.current ? 0 : 1600);
    const t = setInterval(() => setNow(bangkokNow()), 30_000);
    return () => {
      clearTimeout(s);
      clearInterval(t);
    };
  }, []);

  const choose = (id: string) => {
    localStorage.setItem(CLASS_KEY, id);
    setClassId(id);
    setPicking(false);
  };

  const cls = findClass(classId);
  const updated = TIMETABLE.source?.checkedAt ?? TIMETABLE.generatedAt;

  if (!mounted || splash)
    return (
      <WaterScene className="fixed inset-0">
        <div className="absolute inset-x-0 bottom-[16%] text-center text-white">
          <p className="font-hand font-bold text-4xl">คณะราษฎร์วันนี้</p>
          <p className="mt-2 text-sm text-white/60">กำลังดำน้ำลงไปเอาตาราง…</p>
        </div>
      </WaterScene>
    );

  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-md flex-col pb-[calc(6.5rem+var(--dock)+env(safe-area-inset-bottom))]">
      <header className="flex items-center justify-between px-5 pb-2 pt-4">
        <p className="font-hand font-bold text-lg font-semibold">คณะราษฎร์วันนี้</p>
        {cls && (
          <button
            onClick={() => {
              setTab("me");
              setPicking(true);
            }}
            className="press h-9 rounded-full bg-black px-4 text-sm font-semibold text-white"
            aria-label="เปลี่ยนห้อง"
          >
            ม.{cls.id}
          </button>
        )}
      </header>

      <main className="flex flex-col gap-4 px-4 pt-2">
        {tab === "me" && (!cls || picking) ? (
          <ClassPicker current={cls?.id ?? null} onPick={choose} onCancel={cls ? () => setPicking(false) : undefined} />
        ) : tab === "me" && cls ? (
          <TodayView cls={cls} now={now} />
        ) : tab === "map" ? (
          <CrowdView cls={cls} now={now} />
        ) : tab === "learn" ? (
          <LearnView defaultGrade={cls ? Number(cls.id.split("/")[0]) : null} />
        ) : tab === "music" ? (
          <MusicView />
        ) : tab === "chat" ? (
          <ChatView />
        ) : (
          <FindView now={now} />
        )}
      </main>

      {tab !== "chat" && (
        <footer className="mt-10 px-6 text-center text-[11px] leading-relaxed text-black/40">
          โปรเจกต์ของนักเรียน ไม่ใช่เว็บทางการของโรงเรียน
          <span className="mt-1 flex justify-center gap-4">
            <Link href="/privacy" className="underline">ความเป็นส่วนตัว</Link>
            <Link href="/poster" className="underline">โปสเตอร์ QR</Link>
            <button onClick={() => window.dispatchEvent(new Event(OPEN_INSTALL))} className="underline">ติดตั้งแอป</button>
          </span>
          ตารางเช็กล่าสุด {new Date(updated).toLocaleDateString("th-TH", { day: "numeric", month: "short", timeZone: "Asia/Bangkok" })}
        </footer>
      )}

      <nav className="fixed inset-x-0 bottom-0 z-20 mx-auto max-w-md rounded-t-[28px] bg-[#141414] px-2 pt-2 pb-[calc(0.5rem+var(--dock)+env(safe-area-inset-bottom))] text-white">
        <div className="flex justify-between">
          {TABS.map(([key, icon, label]) => {
            const on = tab === key;
            return (
              <button
                key={key}
                onClick={() => setTab(key)}
                aria-current={on ? "page" : undefined}
                className="press flex h-14 flex-1 flex-col items-center justify-center gap-1"
              >
                <span className={`flex h-8 w-14 items-center justify-center rounded-full transition-colors duration-200 ${on ? "bg-[#B5D45B] text-[#141414]" : "text-white/70"}`}>
                  {key === "music" && music.playing && !on ? (
                    <span className="eq flex h-5 items-end gap-[3px]" aria-label="กำลังเล่นเพลง">
                      <i className="block h-5 w-[3px] rounded-full bg-white" />
                      <i className="block h-5 w-[3px] rounded-full bg-white" />
                      <i className="block h-5 w-[3px] rounded-full bg-white" />
                    </span>
                  ) : (
                    <NavIcon name={icon} size={22} />
                  )}
                </span>
                <span className={`text-[11px] font-semibold leading-none ${on ? "text-white" : "text-white/55"}`}>{label}</span>
              </button>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
