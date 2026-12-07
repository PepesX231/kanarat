"use client";

import { useEffect, useRef, useState } from "react";
import { getBackend } from "@/lib/backend";
import { Icon } from "./ink";

/* ---------- ลิงก์ไฟล์ (ไฟล์ไม่สาธารณะ ขอลิงก์ชั่วคราวทีละชุด) ---------- */
const urlCache = new Map<string, string>();

export function useMediaUrls(paths: string[]) {
  const [, setVer] = useState(0);
  const key = [...new Set(paths)].sort().join("|");
  useEffect(() => {
    const missing = key.split("|").filter((p) => p && !urlCache.has(p));
    if (!missing.length) return;
    let alive = true;
    getBackend()
      .mediaUrls(missing)
      .then((m) => {
        Object.entries(m).forEach(([p, u]) => urlCache.set(p, u));
        if (alive) setVer((v) => v + 1);
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [key]);
  return (p: string | null | undefined) => (p ? urlCache.get(p) ?? null : null);
}

/* ---------- ย่อรูปก่อนส่ง (ไฟล์เล็ก ส่งไว ไม่เกิน 5 MB) ---------- */
export async function shrinkImage(file: File): Promise<{ blob: Blob; ext: "webp" | "jpg" }> {
  const bmp = await createImageBitmap(file).catch(() => {
    throw new Error("รูปนี้ใช้ไม่ได้ ลองรูปอื่น");
  });
  const max = 1600;
  const s = Math.min(1, max / Math.max(bmp.width, bmp.height));
  const c = document.createElement("canvas");
  c.width = Math.round(bmp.width * s);
  c.height = Math.round(bmp.height * s);
  c.getContext("2d")!.drawImage(bmp, 0, 0, c.width, c.height);
  bmp.close();
  const as = (type: string) => new Promise<Blob | null>((r) => c.toBlob(r, type, 0.82));
  const webp = await as("image/webp");
  if (webp && webp.type === "image/webp") return { blob: webp, ext: "webp" };
  const jpg = await as("image/jpeg");
  if (!jpg) throw new Error("รูปนี้ใช้ไม่ได้ ลองรูปอื่น");
  return { blob: jpg, ext: "jpg" };
}

/* ---------- รูปในแชท ---------- */
export function ImageBubble({ url, mine }: { url: string | null; mine: boolean }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button
        onClick={() => url && setOpen(true)}
        className={`block overflow-hidden rounded-[22px] ${mine ? "rounded-br-md" : "rounded-bl-md"} bg-[#E2E9CF]`}
        aria-label="ดูรูป"
      >
        {url ? (
          // eslint-disable-next-line @next/next/no-img-element -- ลิงก์ชั่วคราวจาก Storage
          <img src={url} alt="" className="max-h-72 w-auto max-w-full object-cover" loading="lazy" />
        ) : (
          <span className="block h-48 w-48 animate-pulse" />
        )}
      </button>
      {open && url && (
        <button onClick={() => setOpen(false)} className="fixed inset-0 z-50 flex items-center justify-center bg-black/90 p-4" aria-label="ปิดรูป">
          {/* eslint-disable-next-line @next/next/no-img-element -- ดูรูปเต็มจอ */}
          <img src={url} alt="" className="max-h-full max-w-full rounded-2xl object-contain" />
        </button>
      )}
    </>
  );
}

/* ---------- ข้อความเสียง: แท่งคลื่นแบบ IG ---------- */
const LEVELS = "0123456789abcdefghijklmnopqrstuvwxyz";
const levelOf = (ch: string) => Math.max(0, LEVELS.indexOf(ch)) / 35;
const fmt = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;

function Bars({ wave, progress, mine }: { wave: string; progress: number; mine: boolean }) {
  const bars = (wave || "5".repeat(24)).split("").filter((_, i, a) => a.length <= 24 || i % Math.ceil(a.length / 24) === 0);
  return (
    <span className="flex h-8 min-w-0 flex-1 items-center gap-[2px] overflow-hidden">
      {bars.map((ch, i) => {
        const played = i / bars.length < progress;
        return (
          <i
            key={i}
            className="block w-[3px] shrink-0 rounded-full transition-colors"
            style={{
              height: `${18 + levelOf(ch) * 82}%`,
              background: mine ? (played ? "#B5D45B" : "rgba(255,255,255,.35)") : played ? "#141414" : "rgba(20,20,20,.22)",
            }}
          />
        );
      })}
    </span>
  );
}

export function VoiceBubble({ url, duration, wave, mine }: { url: string | null; duration: number; wave: string; mine: boolean }) {
  const audio = useRef<HTMLAudioElement | null>(null);
  const [playing, setPlaying] = useState(false);
  const [t, setT] = useState(0);
  useEffect(() => () => audio.current?.pause(), []);
  const toggle = () => {
    if (!url) return;
    if (!audio.current) {
      const a = new Audio(url);
      a.ontimeupdate = () => setT(a.currentTime);
      a.onended = () => {
        setPlaying(false);
        setT(0);
      };
      audio.current = a;
    }
    const a = audio.current;
    if (a.paused) {
      // หยุดเสียงอื่นที่เล่นอยู่
      window.dispatchEvent(new CustomEvent("kanarat:voice", { detail: a }));
      a.play().then(() => setPlaying(true)).catch(() => setPlaying(false));
    } else {
      a.pause();
      setPlaying(false);
    }
  };
  useEffect(() => {
    const stop = (e: Event) => {
      if ((e as CustomEvent).detail !== audio.current && audio.current && !audio.current.paused) {
        audio.current.pause();
        setPlaying(false);
      }
    };
    window.addEventListener("kanarat:voice", stop);
    return () => window.removeEventListener("kanarat:voice", stop);
  }, []);
  return (
    <span
      className={`flex w-56 items-center gap-2 rounded-[22px] py-1.5 pl-1.5 pr-4 ${mine ? "rounded-br-md bg-[#141414] text-white" : "rounded-bl-md bg-white"}`}
    >
      <button
        onClick={toggle}
        disabled={!url}
        className={`press flex h-10 w-10 shrink-0 items-center justify-center rounded-full ${mine ? "bg-[#B5D45B] text-[#141414]" : "bg-[#141414] text-white"} disabled:opacity-40`}
        aria-label={playing ? "หยุด" : "เล่นเสียง"}
      >
        <Icon name={playing ? "pause" : "play"} size={18} />
      </button>
      <Bars wave={wave} progress={duration ? t / duration : 0} mine={mine} />
      <span className={`w-8 shrink-0 text-right text-xs tabular-nums ${mine ? "text-white/60" : "text-black/45"}`}>
        {fmt(playing || t ? t : duration)}
      </span>
    </span>
  );
}

/* ---------- อัดเสียง ---------- */
const MAX_SEC = 60;

function pickMime() {
  const opts = [
    ["audio/webm;codecs=opus", "webm"],
    ["audio/webm", "webm"],
    ["audio/mp4", "m4a"],
  ] as const;
  for (const [m, ext] of opts) if (typeof MediaRecorder !== "undefined" && MediaRecorder.isTypeSupported(m)) return { mime: m, ext };
  return { mime: "", ext: "m4a" as const };
}

export function canRecord() {
  return typeof window !== "undefined" && !!navigator.mediaDevices?.getUserMedia && typeof MediaRecorder !== "undefined";
}

/** แถบอัดเสียง: กดไมค์แล้วอัดเลย แตะส่ง หรือแตะถังขยะทิ้ง */
export function VoiceRecorder({
  onSend,
  onCancel,
  onError,
}: {
  onSend: (blob: Blob, ext: string, duration: number, wave: string) => void;
  onCancel: () => void;
  onError: (msg: string) => void;
}) {
  const [sec, setSec] = useState(0);
  const [live, setLive] = useState<number[]>([]);
  const rec = useRef<MediaRecorder | null>(null);
  const levels = useRef<number[]>([]);
  const send = useRef(false);
  const started = useRef(0);

  useEffect(() => {
    let stream: MediaStream | null = null;
    let ctx: AudioContext | null = null;
    let timer = 0;
    let cancelled = false;
    const chunks: Blob[] = [];
    const { mime, ext } = pickMime();

    navigator.mediaDevices
      .getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } })
      .then((s) => {
        if (cancelled) return s.getTracks().forEach((t) => t.stop());
        stream = s;
        const r = new MediaRecorder(s, mime ? { mimeType: mime, audioBitsPerSecond: 48000 } : undefined);
        rec.current = r;
        r.ondataavailable = (e) => e.data.size && chunks.push(e.data);
        r.onstop = () => {
          stream?.getTracks().forEach((t) => t.stop());
          void ctx?.close();
          clearInterval(timer);
          if (!send.current) return;
          const dur = Math.min(MAX_SEC, Math.max(1, Math.round((Date.now() - started.current) / 1000)));
          const blob = new Blob(chunks, { type: (r.mimeType || mime || "audio/mp4").split(";")[0] });
          onSend(blob, blob.type.includes("webm") ? "webm" : ext, dur, toWave(levels.current));
        };
        // วัดความดังทุก 80ms เอาไว้วาดคลื่น
        ctx = new AudioContext();
        const an = ctx.createAnalyser();
        an.fftSize = 512;
        ctx.createMediaStreamSource(s).connect(an);
        const buf = new Uint8Array(an.fftSize);
        started.current = Date.now();
        r.start(250);
        timer = window.setInterval(() => {
          an.getByteTimeDomainData(buf);
          let sum = 0;
          for (const v of buf) sum += ((v - 128) / 128) ** 2;
          const lv = Math.min(1, Math.sqrt(sum / buf.length) * 4);
          levels.current.push(lv);
          setLive((l) => [...l.slice(-31), lv]);
          const s2 = (Date.now() - started.current) / 1000;
          setSec(s2);
          if (s2 >= MAX_SEC) {
            send.current = true;
            r.stop();
          }
        }, 80);
      })
      .catch(() => {
        onError("เปิดไมค์ไม่ได้ ให้สิทธิ์ไมค์ก่อน");
        onCancel();
      });

    return () => {
      cancelled = true;
      clearInterval(timer);
      if (rec.current?.state === "recording") rec.current.stop();
      stream?.getTracks().forEach((t) => t.stop());
    };
    // เริ่มอัดครั้งเดียวตอนเปิดแถบ
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const stop = (doSend: boolean) => {
    send.current = doSend;
    if (rec.current?.state === "recording") rec.current.stop();
    if (!doSend) onCancel();
  };

  return (
    <div className="flex h-14 items-center gap-2 rounded-full bg-[#141414] pl-1.5 pr-1.5 text-white">
      <button onClick={() => stop(false)} className="press flex h-11 w-11 items-center justify-center rounded-full bg-white/10" aria-label="ทิ้งเสียง">
        <Icon name="trash" size={18} />
      </button>
      <span className="live-dot h-2.5 w-2.5 shrink-0 rounded-full bg-[#ff5a5a]" />
      <span className="w-9 text-sm tabular-nums">{fmt(sec)}</span>
      <span className="flex h-8 min-w-0 flex-1 items-center justify-end gap-[2px] overflow-hidden">
        {live.map((lv, i) => (
          <i key={i} className="block w-[3px] shrink-0 rounded-full bg-[#B5D45B]" style={{ height: `${15 + lv * 85}%` }} />
        ))}
      </span>
      <button
        onClick={() => stop(true)}
        disabled={sec < 0.6}
        className="press flex h-11 w-11 items-center justify-center rounded-full bg-[#B5D45B] text-[#141414] disabled:opacity-40"
        aria-label="ส่งเสียง"
      >
        <Icon name="send" size={18} />
      </button>
    </div>
  );
}

/** ย่อความดังทั้งหมดเหลือ 32 แท่ง เก็บเป็นตัวอักษร 0-9a-z */
function toWave(levels: number[]) {
  const n = 32;
  if (!levels.length) return "";
  const peak = Math.max(0.05, ...levels);
  let out = "";
  for (let i = 0; i < n; i++) {
    const a = Math.floor((i * levels.length) / n);
    const b = Math.max(a + 1, Math.floor(((i + 1) * levels.length) / n));
    const seg = levels.slice(a, b);
    const v = seg.reduce((x, y) => x + y, 0) / seg.length / peak;
    out += LEVELS[Math.round(Math.min(1, v) * 35)];
  }
  return out;
}
