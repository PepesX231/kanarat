"use client";

import { useEffect, useState } from "react";
import { isSchoolEmail } from "@/lib/types";
import { enablePush, PUSH_CHANGED, pushState } from "@/lib/push";
import { useMe } from "./ChatView";
import { Clay } from "./clay";
import { installed } from "./InstallApp";
import { Sheet } from "./Profile";

const ASK_KEY = "kanarat-push-ask";
const WAIT_DAYS = 3;

/** เปิดเว็บแล้วถามเปิดแจ้งเตือนเลย (กล่องของเราก่อน กด "เปิด" แล้วกล่องของระบบถึงขึ้น) */
export default function PushPrompt() {
  const { user } = useMe();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!user || !isSchoolEmail(user.email) || !installed()) return;
    const last = Number(localStorage.getItem(ASK_KEY) || 0);
    if (Date.now() - last < WAIT_DAYS * 864e5) return;
    let alive = true;
    const t = setTimeout(async () => {
      const st = await pushState().catch(() => "unsupported");
      if (alive && st === "off") setOpen(true);
    }, 1500);
    return () => {
      alive = false;
      clearTimeout(t);
    };
  }, [user]);

  if (!open) return null;
  const later = () => {
    localStorage.setItem(ASK_KEY, String(Date.now()));
    setOpen(false);
  };
  const yes = async () => {
    setBusy(true);
    await enablePush().catch(() => null);
    localStorage.setItem(ASK_KEY, String(Date.now()));
    window.dispatchEvent(new Event(PUSH_CHANGED));
    setOpen(false);
  };

  return (
    <Sheet onClose={later}>
      <div className="flex flex-col items-center gap-3 pb-1 pt-2 text-center">
        <div className="float h-36 w-36">
          <Clay name="bubble" className="h-full w-full" />
        </div>
        <p className="text-[1.7rem] font-bold leading-tight">เปิดแจ้งเตือน</p>
        <p className="text-black/55">เพื่อนทักในห้อง เด้งทันที</p>
        <button
          onClick={yes}
          disabled={busy}
          className="press mt-3 h-14 w-full rounded-full bg-[#B5D45B] text-[17px] font-bold text-[#141414] disabled:opacity-50"
        >
          เปิด
        </button>
        <button onClick={later} className="press h-12 w-full rounded-full font-semibold text-black/55">
          ไว้ทีหลัง
        </button>
      </div>
    </Sheet>
  );
}
