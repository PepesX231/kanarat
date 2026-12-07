"use client";

import { useEffect, useRef, useState } from "react";
import { bangkokNow, findClass } from "@/lib/timetable";
import ChatView, { useMe } from "./ChatView";
import MeView from "./MeView";
import PushPrompt from "./PushPrompt";
import { Avatar } from "./Profile";
import ClassPicker from "./ClassPicker";
import CrowdView from "./CrowdView";
import FindView from "./FindView";
import LearnView from "./LearnView";
import { Icon, NavIcon, type NavIconName } from "./ink";
import MusicView, { usePlayer } from "./MusicView";
import TodayView from "./TodayView";
import WaterScene from "./WaterScene";

type Tab = "me" | "profile" | "map" | "learn" | "music" | "chat" | "find";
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
  const { me } = useMe();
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
    // เปิดจากแจ้งเตือนแชท
    if (new URLSearchParams(location.search).has("room")) setTab("chat");
    const onMsg = (e: MessageEvent) => {
      if (e.data?.type === "open-room") setTab("chat");
    };
    navigator.serviceWorker?.addEventListener("message", onMsg);
    // ลง service worker ไว้ก่อน กดกระดิ่งแล้วจะเร็ว
    navigator.serviceWorker?.register("/sw.js").catch(() => {});
    return () => {
      clearTimeout(s);
      clearInterval(t);
      navigator.serviceWorker?.removeEventListener("message", onMsg);
    };
  }, []);

  const choose = (id: string) => {
    localStorage.setItem(CLASS_KEY, id);
    setClassId(id);
    setPicking(false);
  };

  const cls = findClass(classId);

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
    <div className="mx-auto flex min-h-dvh w-full max-w-md flex-col pb-[calc(6.5rem+var(--dock)+var(--bar)+env(safe-area-inset-bottom))]">
      <header className="flex items-center justify-between px-5 pb-2 pt-4">
        <p className="font-hand font-bold text-lg font-semibold">คณะราษฎร์วันนี้</p>
        <button
          onClick={() => setTab("profile")}
          className="press rounded-full"
          aria-label="ฉัน"
          aria-current={tab === "profile" ? "page" : undefined}
        >
          {me ? (
            <Avatar p={me} size={40} />
          ) : (
            <span className="flex h-10 w-10 items-center justify-center rounded-full bg-black text-white">
              <Icon name="person" size={22} />
            </span>
          )}
        </button>
      </header>

      <main className="flex flex-col gap-4 px-4 pt-2">
        {(tab === "me" && !cls) || picking ? (
          <ClassPicker current={cls?.id ?? null} onPick={choose} onCancel={cls ? () => setPicking(false) : undefined} />
        ) : tab === "profile" ? (
          <MeView myClass={cls?.id ?? null} onPickClass={() => setPicking(true)} />
        ) : tab === "me" && cls ? (
          <TodayView cls={cls} now={now} />
        ) : tab === "map" ? (
          <CrowdView cls={cls} now={now} />
        ) : tab === "learn" ? (
          <LearnView defaultGrade={cls ? Number(cls.id.split("/")[0]) : null} />
        ) : tab === "music" ? (
          <MusicView />
        ) : tab === "chat" ? (
          <ChatView myClass={cls?.id ?? null} />
        ) : (
          <FindView now={now} />
        )}
      </main>


      <PushPrompt />

      <nav className="fixed inset-x-0 bottom-0 z-20 mx-auto max-w-md rounded-t-[28px] bg-[#141414] px-2 pt-2 pb-[calc(0.5rem+var(--dock)+env(safe-area-inset-bottom))] text-white">
        <div className="flex justify-between">
          {TABS.map(([key, icon, label]) => {
            const on = tab === key;
            return (
              <button
                key={key}
                onClick={() => {
                  setTab(key);
                  setPicking(false);
                }}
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
