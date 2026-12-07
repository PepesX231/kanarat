"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";

// หน้าเปิดเว็บ: K เด้ง → ซูมออกไปซ้าย → พิมพ์ "คณะราษฎร์วันนี้" → ขีดเส้นใต้ "วันนี้" → เข้าเว็บ
const HEAD = "คณะราษฎร์";
const TAIL = "วันนี้";
const graphemes = (s: string) =>
  typeof Intl !== "undefined" && "Segmenter" in Intl
    ? [...new Intl.Segmenter("th", { granularity: "grapheme" }).segment(s)].map((x) => x.segment)
    : [...s];

export const SPLASH_MS = 3000;

export default function Splash({ onDone }: { onDone: () => void }) {
  const head = graphemes(HEAD);
  const tail = graphemes(TAIL);
  const total = head.length + tail.length;
  const [n, setN] = useState(0);
  const [leaving, setLeaving] = useState(false);
  const logo = useRef<HTMLImageElement>(null);
  const word = useRef<HTMLSpanElement>(null);

  // K เริ่มกลางจอ: เลื่อนไปทางขวาครึ่งหนึ่งของความกว้างชื่อเต็ม
  useLayoutEffect(() => {
    if (logo.current && word.current) logo.current.style.setProperty("--k-center", `${(word.current.offsetWidth + 6) / 2}px`);
  }, []);

  useEffect(() => {
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduce) {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- ไม่เล่นแอนิเมชัน: โชว์ชื่อเต็มทันที
      setN(total);
      const t = setTimeout(onDone, 900);
      return () => clearTimeout(t);
    }
    // เริ่มพิมพ์หลัง K ซูมออก (1.15 วิ) พิมพ์ทีละตัว
    let i = 0;
    let typing = 0;
    const start = setTimeout(() => {
      typing = window.setInterval(() => {
        i++;
        setN(i);
        if (i >= total) clearInterval(typing);
      }, 75);
    }, 1150);
    const out = setTimeout(() => setLeaving(true), SPLASH_MS - 350);
    const done = setTimeout(onDone, SPLASH_MS);
    return () => {
      clearTimeout(start);
      clearInterval(typing);
      clearTimeout(out);
      clearTimeout(done);
    };
  }, [onDone, total]);

  const typedHead = head.slice(0, n).join("");
  const typedTail = tail.slice(0, Math.max(0, n - head.length)).join("");
  const finished = n >= total;

  return (
    <button
      onClick={onDone}
      aria-label="เข้าเว็บ"
      className={`splash fixed inset-0 z-[60] flex items-center justify-center overflow-hidden bg-[#EDF2DF] ${leaving ? "splash-out" : ""}`}
    >
      <span className="flex items-center">
        {/* eslint-disable-next-line @next/next/no-img-element -- โลโก้ K ของผู้ทำเว็บ (ตัดพื้นหลังแล้ว) */}
        <img ref={logo} src="/brand/k-logo.webp" alt="" className="splash-k h-[5.5rem] w-auto shrink-0" />
        <span ref={word} className="relative ml-1.5 whitespace-nowrap font-hand text-[min(2.7rem,9.4vw)] font-bold leading-none text-[#141414]">
          {/* จองที่ไว้เท่าชื่อเต็ม ตัวหนังสือจะได้ไม่เลื่อนตอนพิมพ์ */}
          <span className="invisible">
            {HEAD}
            <span className="relative inline-block">
              {TAIL}
              <span className={`splash-line visible absolute -bottom-2.5 left-0 h-[7px] w-full rounded-full bg-[#B5D45B] ${finished ? "on" : ""}`} />
            </span>
          </span>
          <span className="absolute inset-0 text-left">
            {typedHead}
            {typedTail}
            {!finished && n > 0 && <span className="splash-caret ml-0.5 inline-block h-[0.9em] w-[3px] translate-y-[0.1em] rounded-full bg-[#141414]" />}
          </span>
        </span>
      </span>
    </button>
  );
}
