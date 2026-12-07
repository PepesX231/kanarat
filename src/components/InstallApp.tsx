"use client";

import { useEffect, useState } from "react";

// ปุ่มติดตั้งแอปลงเครื่อง
// Android/Chrome: กดปุ่มเดียว ระบบติดตั้งให้ (beforeinstallprompt)
// iPhone: Apple ไม่ให้เว็บติดตั้งเอง จึงแสดงวิธีกด แชร์ > เพิ่มไปยังหน้าจอโฮม
// เปิดลิงก์ที่มี ?install=1 (จาก QR) แผ่นนี้จะเด้งขึ้นเอง

type BIP = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: string }> };
declare global {
  interface Window {
    __bip?: BIP | null;
  }
}

export const OPEN_INSTALL = "kanarat:install";
const SHOWN_KEY = "kanarat-install-shown";

type Kind = "ios" | "android" | "inapp" | "other";

function detect(): Kind {
  const ua = navigator.userAgent;
  if (/Line\/|FBAN|FBAV|Instagram|TikTok|Messenger/i.test(ua)) return "inapp";
  if (/iPhone|iPad|iPod/i.test(ua) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1)) return "ios";
  if (/Android/i.test(ua)) return "android";
  return "other";
}

export function installed() {
  return window.matchMedia("(display-mode: standalone)").matches || (navigator as Navigator & { standalone?: boolean }).standalone === true;
}

export default function InstallApp() {
  const [open, setOpen] = useState(false);
  const [bip, setBip] = useState<BIP | null>(null);
  const [kind, setKind] = useState<Kind>("other");
  const [done, setDone] = useState(false);
  const [bar, setBar] = useState(false);

  useEffect(() => {
    if (installed()) return;
    const k = detect();
    const url = new URL(window.location.href);
    const wantsInstall = url.searchParams.get("install") === "1";

    // LINE เปิดลิงก์ในเบราว์เซอร์ของตัวเอง ซึ่งติดตั้งไม่ได้: สั่งให้เด้งไปเบราว์เซอร์ปกติ
    if (k === "inapp" && /Line\//i.test(navigator.userAgent) && !url.searchParams.has("openExternalBrowser")) {
      url.searchParams.set("openExternalBrowser", "1");
      window.location.replace(url.toString());
      return;
    }

    // eslint-disable-next-line react-hooks/set-state-in-effect -- อ่านอุปกรณ์ได้หลังโหลดหน้าเท่านั้น
    setKind(k);
    if (window.__bip) setBip(window.__bip);
    const onBip = (e: Event) => {
      e.preventDefault();
      window.__bip = e as BIP;
      setBip(e as BIP);
    };
    const onInstalled = () => {
      setDone(true);
      setBip(null);
    };
    const onOpen = () => setOpen(true);
    window.addEventListener("beforeinstallprompt", onBip);
    window.addEventListener("appinstalled", onInstalled);
    window.addEventListener(OPEN_INSTALL, onOpen);
    // ยังไม่ได้ติดตั้ง: แถบติดตั้งค้างไว้ตลอด (เฉพาะหน้าแอป) และเปิดแผ่นติดตั้งให้เองครั้งแรกของการเข้าเว็บ
    const onApp = url.pathname === "/";
    // รอหน้าโหลดใต้น้ำจบก่อน
    const showBar = window.setTimeout(() => setBar(onApp), sessionStorage.getItem("kanarat-splash") === "1" ? 0 : 3100);
    let auto = 0;
    if (onApp && !wantsInstall && sessionStorage.getItem(SHOWN_KEY) !== "1") {
      auto = window.setTimeout(() => {
        sessionStorage.setItem(SHOWN_KEY, "1");
        setOpen(true);
      }, 3800);
    }
    if (wantsInstall) {
      sessionStorage.setItem(SHOWN_KEY, "1");
      setOpen(true);
      url.searchParams.delete("install");
      url.searchParams.delete("openExternalBrowser");
      window.history.replaceState(null, "", url.pathname + url.search + url.hash);
    }
    return () => {
      clearTimeout(auto);
      clearTimeout(showBar);
      window.removeEventListener("beforeinstallprompt", onBip);
      window.removeEventListener("appinstalled", onInstalled);
      window.removeEventListener(OPEN_INSTALL, onOpen);
    };
  }, []);

  // เว้นที่ให้แถบติดตั้ง (เนื้อหาและช่องพิมพ์แชทจะไม่โดนบัง)
  useEffect(() => {
    document.documentElement.style.setProperty("--bar", bar && !done ? "4.75rem" : "0px");
  }, [bar, done]);

  if (!open)
    return bar && !done ? (
      <button
        onClick={() => setOpen(true)}
        className="press fixed inset-x-3 z-30 mx-auto flex h-16 max-w-[26rem] items-center gap-3 rounded-[22px] bg-white pl-2 pr-2 text-left text-[#141414] shadow-[0_10px_30px_rgba(20,20,20,.18)]"
        style={{ bottom: "calc(5.25rem + var(--dock) + env(safe-area-inset-bottom))" }}
        aria-label="ติดตั้งแอป"
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/icons/icon-192.png" alt="" className="h-12 w-12 rounded-[14px]" />
        <span className="min-w-0 flex-1">
          <span className="block font-bold leading-tight">ติดตั้งแอป</span>
          <span className="block text-xs text-black/50">เปิดไว เด้งแจ้งเตือนได้</span>
        </span>
        <span className="flex h-11 items-center rounded-full bg-[#141414] px-5 text-sm font-bold text-[#B5D45B]">ติดตั้ง</span>
      </button>
    ) : null;

  const install = async () => {
    if (!bip) return;
    await bip.prompt();
    const { outcome } = await bip.userChoice;
    window.__bip = null;
    setBip(null);
    if (outcome === "accepted") setDone(true);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/40" onClick={() => setOpen(false)}>
      <div
        role="dialog"
        aria-label="ติดตั้งแอป"
        className="w-full max-w-md rounded-t-[32px] bg-[#EDF2DF] px-6 pt-3 pb-[calc(1.5rem+env(safe-area-inset-bottom))] text-[#141414]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mx-auto mb-4 h-1.5 w-12 rounded-full bg-black/15" />
        <div className="flex items-center gap-4">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/icons/icon-192.png" alt="" className="h-16 w-16 rounded-[18px] shadow-lg" />
          <div className="min-w-0">
            <p className="font-hand text-2xl font-bold leading-tight">คณะราษฎร์วันนี้</p>
            <p className="text-sm text-black/55">ติดตั้งลงหน้าจอโฮม เปิดได้เหมือนแอป</p>
          </div>
        </div>

        {done ? (
          <p className="mt-5 rounded-2xl bg-[#B5D45B] p-4 text-center font-semibold">ติดตั้งแล้ว ดูไอคอนที่หน้าจอโฮมได้เลย</p>
        ) : bip ? (
          <button onClick={install} className="mt-5 w-full rounded-full bg-[#141414] py-4 text-lg font-bold text-[#B5D45B] active:scale-[.98]">
            ติดตั้งแอป
          </button>
        ) : kind === "ios" ? (
          <ol className="mt-5 space-y-3">
            <Step n={1}>
              กดปุ่ม <b>แชร์</b> <ShareIcon /> ที่แถบล่างของ Safari
            </Step>
            <Step n={2}>
              เลื่อนหา <b>เพิ่มไปยังหน้าจอโฮม</b> <PlusIcon />
            </Step>
            <Step n={3}>
              กด <b>เพิ่ม</b> มุมขวาบน เสร็จแล้ว
            </Step>
          </ol>
        ) : kind === "inapp" ? (
          <p className="mt-5 rounded-2xl bg-white p-4 text-sm leading-relaxed">
            แอปนี้เปิดลิงก์ในหน้าต่างของตัวเอง ซึ่งติดตั้งไม่ได้ กด <b>⋯</b> หรือ <b>⋮</b> มุมจอ แล้วเลือก <b>เปิดในเบราว์เซอร์</b> (Safari หรือ Chrome) จากนั้นสแกนหรือเปิดลิงก์อีกครั้ง
          </p>
        ) : (
          <ol className="mt-5 space-y-3">
            <Step n={1}>
              กดเมนู <b>⋮</b> มุมขวาบนของ Chrome
            </Step>
            <Step n={2}>
              เลือก <b>ติดตั้งแอป</b> หรือ <b>เพิ่มลงในหน้าจอหลัก</b>
            </Step>
          </ol>
        )}

        <button onClick={() => setOpen(false)} className="mt-4 w-full py-2 text-sm font-semibold text-black/50">
          ไว้ทีหลัง
        </button>
      </div>
    </div>
  );
}

function Step({ n, children }: { n: number; children: React.ReactNode }) {
  return (
    <li className="flex items-center gap-3 rounded-2xl bg-white p-3 text-[15px]">
      <span className="grid h-8 w-8 flex-none place-items-center rounded-full bg-[#B5D45B] font-bold">{n}</span>
      <span className="flex flex-wrap items-center gap-1">{children}</span>
    </li>
  );
}

function ShareIcon() {
  return (
    <svg viewBox="0 0 24 24" className="inline h-5 w-5 text-[#0A84FF]" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="M12 3v12M7 8l5-5 5 5M5 12v7a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-7" />
    </svg>
  );
}

function PlusIcon() {
  return (
    <svg viewBox="0 0 24 24" className="inline h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden>
      <rect x="3" y="3" width="18" height="18" rx="4" />
      <path d="M12 8v8M8 12h8" />
    </svg>
  );
}
