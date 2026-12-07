"use client";

import Link from "next/link";
import { useState } from "react";
import { getBackend, type FeedbackKind } from "@/lib/backend";
import { isSchoolEmail } from "@/lib/types";
import { Clay, type ClayName } from "./clay";
import { GoogleG, useMe } from "./ChatView";
import { Icon } from "./ink";
import { OPEN_INSTALL } from "./InstallApp";
import { ProfileCard, ProfileEditor, Sheet } from "./Profile";

const GITHUB = "https://github.com/PepesX231";
const REPO = "https://github.com/PepesX231/kanarat";

function Tile({ art, label, bg, fg, onClick, href }: { art: ClayName; label: string; bg: string; fg: string; onClick?: () => void; href?: string }) {
  const inner = (
    <>
      <span className="absolute -bottom-4 -right-4 h-28 w-28">
        <Clay name={art} className="h-full w-full" />
      </span>
      <span className="relative text-[17px] font-bold leading-tight">{label}</span>
    </>
  );
  const cls = "press relative flex h-36 flex-col overflow-hidden rounded-[28px] p-4 text-left";
  return href ? (
    <a href={href} target="_blank" rel="noreferrer" className={cls} style={{ background: bg, color: fg }}>
      {inner}
    </a>
  ) : (
    <button onClick={onClick} className={cls} style={{ background: bg, color: fg }}>
      {inner}
    </button>
  );
}

export default function MeView({ myClass, onPickClass }: { myClass: string | null; onPickClass: () => void }) {
  const backend = getBackend();
  const { user, me } = useMe();
  const [sheet, setSheet] = useState<"edit" | "report" | "contact" | null>(null);
  const signedIn = !!user && isSchoolEmail(user.email);

  return (
    <div className="flex flex-col gap-4">
      {user === undefined ? (
        <div className="h-72 animate-pulse rounded-[32px] bg-[#E2E9CF]" />
      ) : signedIn && me ? (
        <button onClick={() => setSheet("edit")} className="press relative text-left" aria-label="แต่งโปรไฟล์">
          <ProfileCard p={me} />
          <span className="absolute right-4 top-4 flex h-10 items-center gap-1 rounded-full bg-black/80 px-4 text-sm font-semibold text-white">
            แต่ง
          </span>
        </button>
      ) : (
        <div className="relative h-56 overflow-hidden rounded-[32px] bg-[#141414] p-6 text-white">
          <h1 className="font-hand text-[3rem] font-bold leading-none">ฉัน</h1>
          <div className="float absolute -bottom-6 -right-6 h-48 w-48">
            <Clay name="star" className="h-full w-full" />
          </div>
          <button
            onClick={() => backend.signIn().catch(() => {})}
            className="press absolute bottom-6 left-6 flex h-12 items-center gap-2 rounded-full bg-[#B5D45B] px-5 font-bold text-[#141414]"
          >
            <GoogleG /> เข้าสู่ระบบ
          </button>
        </div>
      )}

      <div className="grid grid-cols-2 gap-3">
        <Tile art="home" label={myClass ? `ม.${myClass}` : "เลือกห้อง"} bg="#ffffff" fg="#141414" onClick={onPickClass} />
        <Tile art="trophy" label="ติดตั้งแอป" bg="#141414" fg="#ffffff" onClick={() => window.dispatchEvent(new Event(OPEN_INSTALL))} />
        <Tile art="ghost" label="แจ้งปัญหา" bg="#B5D45B" fg="#141414" onClick={() => setSheet("report")} />
        <Tile art="heart" label="คนทำเว็บ" bg="#E2E9CF" fg="#141414" onClick={() => setSheet("contact")} />
      </div>

      <div className="flex flex-wrap justify-center gap-2 pt-2 text-sm">
        <Link href="/privacy" className="press rounded-full bg-white px-4 py-2 font-semibold">ความเป็นส่วนตัว</Link>
        <Link href="/poster" className="press rounded-full bg-white px-4 py-2 font-semibold">QR</Link>
        <a href="tel:1387" className="press rounded-full bg-white px-4 py-2 font-semibold">สายด่วนเด็ก 1387</a>
        {user && (
          <button onClick={() => backend.signOut()} className="press rounded-full bg-white px-4 py-2 font-semibold">
            ออกจากระบบ
          </button>
        )}
      </div>
      <p className="text-center text-[11px] text-black/40">โปรเจกต์ของนักเรียน ไม่ใช่เว็บทางการของโรงเรียน</p>

      {sheet === "edit" && me && user && (
        <Sheet onClose={() => setSheet(null)}>
          <ProfileEditor start={me} myPhoto={user.photo} myClass={myClass} onClose={() => setSheet(null)} />
        </Sheet>
      )}
      {sheet === "report" && (
        <Sheet onClose={() => setSheet(null)}>
          <Report onDone={() => setSheet(null)} />
        </Sheet>
      )}
      {sheet === "contact" && (
        <Sheet onClose={() => setSheet(null)}>
          <Contact onReport={() => setSheet("report")} />
        </Sheet>
      )}
    </div>
  );
}

const KINDS: [FeedbackKind, ClayName, string][] = [
  ["bug", "ghost", "พัง"],
  ["idea", "star", "ไอเดีย"],
  ["other", "bubble", "อื่น ๆ"],
];

function Report({ onDone }: { onDone: () => void }) {
  const backend = getBackend();
  const [kind, setKind] = useState<FeedbackKind>("bug");
  const [body, setBody] = useState("");
  const [contact, setContact] = useState("");
  const [state, setState] = useState<"idle" | "sending" | "sent" | "error">("idle");

  if (state === "sent")
    return (
      <div className="flex flex-col items-center gap-3 py-6 text-center">
        <div className="h-32 w-32">
          <Clay name="heart" className="h-full w-full" />
        </div>
        <p className="text-2xl font-bold">ขอบคุณ!</p>
        <button onClick={onDone} className="press mt-2 h-12 w-full rounded-full bg-[#141414] font-semibold text-white">
          ปิด
        </button>
      </div>
    );

  const send = async () => {
    setState("sending");
    try {
      await backend.sendFeedback(kind, body.trim(), contact.trim());
      setState("sent");
    } catch {
      setState("error");
    }
  };

  return (
    <div className="flex flex-col gap-3">
      <p className="text-2xl font-bold">แจ้งปัญหา</p>
      <div className="grid grid-cols-3 gap-2">
        {KINDS.map(([k, art, label]) => (
          <button
            key={k}
            onClick={() => setKind(k)}
            aria-pressed={kind === k}
            className={`press flex flex-col items-center gap-1 rounded-[22px] p-3 font-semibold ${kind === k ? "bg-[#141414] text-white" : "bg-[#EDF2DF]"}`}
          >
            <span className="h-12 w-12">
              <Clay name={art} className="h-full w-full" />
            </span>
            {label}
          </button>
        ))}
      </div>
      <textarea
        value={body}
        onChange={(e) => setBody(e.target.value.slice(0, 500))}
        rows={4}
        placeholder="เกิดอะไรขึ้น…"
        className="rounded-[22px] bg-[#EDF2DF] p-4 text-[16px] outline-none"
      />
      <input
        value={contact}
        onChange={(e) => setContact(e.target.value.slice(0, 80))}
        placeholder="ให้ตอบกลับทางไหน (ไม่ใส่ก็ได้)"
        className="h-12 rounded-full bg-[#EDF2DF] px-4 text-[16px] outline-none"
      />
      {state === "error" && <p className="text-center text-sm">ส่งไม่ได้ ลองใหม่อีกที</p>}
      <button
        onClick={send}
        disabled={body.trim().length < 3 || state === "sending"}
        className="press flex h-14 items-center justify-center gap-2 rounded-full bg-[#B5D45B] text-[17px] font-bold text-[#141414] disabled:opacity-40"
      >
        <Icon name="send" size={20} /> ส่ง
      </button>
    </div>
  );
}

function Contact({ onReport }: { onReport: () => void }) {
  return (
    <div className="flex flex-col gap-3">
      <div className="relative h-44 overflow-hidden rounded-[28px] bg-[#141414] p-5 text-white">
        <p className="text-sm text-white/55">ทำโดย</p>
        <p className="font-hand text-[2.6rem] font-bold leading-none">Pepes</p>
        <div className="absolute -bottom-5 -right-5 h-36 w-36">
          <Clay name="heart" className="h-full w-full" />
        </div>
      </div>
      <a href={GITHUB} target="_blank" rel="noreferrer" className="press flex h-14 items-center gap-3 rounded-full bg-[#EDF2DF] px-5 font-semibold">
        <GitHubMark /> GitHub
      </a>
      <a href={REPO} target="_blank" rel="noreferrer" className="press flex h-14 items-center gap-3 rounded-full bg-[#EDF2DF] px-5 font-semibold">
        <Icon name="book" size={22} /> โค้ดของเว็บนี้
      </a>
      <button onClick={onReport} className="press flex h-14 items-center gap-3 rounded-full bg-[#B5D45B] px-5 font-bold text-[#141414]">
        <Icon name="report" size={22} /> ส่งข้อความถึงคนทำ
      </button>
    </div>
  );
}

function GitHubMark() {
  return (
    <svg viewBox="0 0 24 24" width="22" height="22" fill="currentColor" aria-hidden>
      <path d="M12 .5a11.5 11.5 0 0 0-3.6 22.4c.6.1.8-.3.8-.6v-2c-3.2.7-3.9-1.5-3.9-1.5-.5-1.3-1.3-1.7-1.3-1.7-1-.7.1-.7.1-.7 1.2.1 1.8 1.2 1.8 1.2 1 1.8 2.8 1.3 3.5 1 .1-.8.4-1.3.7-1.6-2.6-.3-5.3-1.3-5.3-5.7 0-1.3.5-2.3 1.2-3.1-.1-.3-.5-1.5.1-3.1 0 0 1-.3 3.3 1.2a11.4 11.4 0 0 1 6 0C17.7 4.8 18.7 5 18.7 5c.6 1.6.2 2.8.1 3.1.8.8 1.2 1.8 1.2 3.1 0 4.4-2.7 5.4-5.3 5.7.4.4.8 1.1.8 2.2v3.2c0 .3.2.7.8.6A11.5 11.5 0 0 0 12 .5Z" />
    </svg>
  );
}
