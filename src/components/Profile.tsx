"use client";

import { useEffect, useState, type CSSProperties } from "react";
import { getBackend } from "@/lib/backend";
import { AVATARS, FRAMES, THEME_KEYS, theme, type Profile, type ProfileDraft } from "@/lib/profile";
import { Clay, type ClayName } from "./clay";
import { Icon } from "./ink";

export const PROFILE_CHANGED = "kanarat:profile";

/** ลายพื้นการ์ด ทำด้วย CSS ล้วน */
function patternStyle(k: string): CSSProperties {
  const t = theme(k);
  const c = t.ink === "#ffffff" ? "rgba(255,255,255,.10)" : "rgba(0,0,0,.08)";
  if (t.pattern === "dots") return { backgroundImage: `radial-gradient(${c} 2px, transparent 2.5px)`, backgroundSize: "16px 16px" };
  if (t.pattern === "grid")
    return { backgroundImage: `linear-gradient(${c} 1px, transparent 1px), linear-gradient(90deg, ${c} 1px, transparent 1px)`, backgroundSize: "20px 20px" };
  if (t.pattern === "waves") {
    const svg = `<svg xmlns='http://www.w3.org/2000/svg' width='40' height='16'><path d='M0 8q10-8 20 0t20 0' fill='none' stroke='${c}' stroke-width='2'/></svg>`;
    return { backgroundImage: `url("data:image/svg+xml,${encodeURIComponent(svg)}")`, backgroundSize: "40px 16px" };
  }
  return {};
}

export function themeBg(k: string): CSSProperties {
  const t = theme(k);
  return { background: `linear-gradient(160deg, ${t.a}, ${t.b})`, color: t.ink };
}

/** รูปโปรไฟล์ + กรอบ */
export function Avatar({ p, size = 40, className = "" }: { p: Pick<Profile, "avatar" | "photo" | "theme" | "frame"> | null; size?: number; className?: string }) {
  const t = theme(p?.theme);
  const frame = p?.frame ?? "ring";
  const inner =
    p?.avatar === "photo" && p.photo ? (
      // eslint-disable-next-line @next/next/no-img-element
      <img src={p.photo} alt="" referrerPolicy="no-referrer" className="h-full w-full rounded-full object-cover" />
    ) : p ? (
      <span className="flex h-full w-full items-center justify-center rounded-full" style={{ background: t.b }}>
        <Clay name={(AVATARS as string[]).includes(p.avatar) ? (p.avatar as ClayName) : "star"} className="h-[86%] w-[86%]" />
      </span>
    ) : (
      <span className="flex h-full w-full items-center justify-center rounded-full bg-[#E2E9CF] text-black/40">
        <Icon name="person" size={Math.round(size * 0.5)} />
      </span>
    );
  const pad = Math.max(2, Math.round(size * 0.06));
  const ring: CSSProperties =
    frame === "ring"
      ? { padding: pad, background: t.accent }
      : frame === "double"
        ? { padding: pad, background: t.accent, boxShadow: `0 0 0 ${pad}px #fff, 0 0 0 ${pad * 2}px ${t.accent}` }
        : frame === "glow"
          ? { padding: pad, background: t.a, boxShadow: `0 0 ${size * 0.35}px ${t.a}` }
          : frame === "dash"
            ? { padding: pad, border: `${pad}px dashed ${t.accent}` }
            : {};
  return (
    <span className={`relative inline-flex shrink-0 rounded-full ${className}`} style={{ width: size, height: size }}>
      {frame === "spin" && (
        <span
          className="spin-slow absolute inset-0 rounded-full"
          style={{ background: `conic-gradient(${t.a}, ${t.accent}, #fff, ${t.a})` }}
        />
      )}
      <span className="relative h-full w-full rounded-full" style={frame === "spin" ? { padding: pad } : ring}>
        <span className="block h-full w-full overflow-hidden rounded-full bg-white" style={{ padding: frame === "none" ? 0 : Math.max(1, pad / 2) }}>
          {inner}
        </span>
      </span>
    </span>
  );
}

/** การ์ดโปรไฟล์แบบ Discord */
export function ProfileCard({ p, fallbackName }: { p: Profile | null; fallbackName?: string }) {
  const k = p?.theme ?? "lime";
  const t = theme(k);
  const dark = t.ink === "#ffffff";
  const name = p?.name || fallbackName || "นักเรียน";
  return (
    <div className="relative overflow-hidden rounded-[32px] p-2" style={themeBg(k)}>
      <div className="relative h-28 overflow-hidden rounded-[26px]" style={patternStyle(k)}>
        <div className="float absolute -right-6 -top-5 h-36 w-36 rotate-12 opacity-90">
          <Clay name={p && p.avatar !== "photo" && (AVATARS as string[]).includes(p.avatar) ? (p.avatar as ClayName) : "star"} className="h-full w-full" />
        </div>
      </div>
      <div className="-mt-14 px-3">
        <Avatar p={p} size={96} className="drop-shadow-[0_8px_18px_rgba(0,0,0,.18)]" />
      </div>
      <div className={`mt-2 rounded-[24px] p-4 ${dark ? "bg-black/35" : "bg-white/80"} backdrop-blur`}>
        <p className="font-hand text-[1.7rem] font-bold leading-tight">{name}</p>
        <div className="mt-2 flex flex-wrap items-center gap-1.5 text-[13px] font-semibold">
          {p?.cls && (
            <span className="rounded-full px-3 py-1" style={{ background: t.accent, color: dark ? "#141414" : "#fff" }}>
              ม.{p.cls}
            </span>
          )}
          {p?.status && <span className={`rounded-full px-3 py-1 ${dark ? "bg-white/15" : "bg-black/[.06]"}`}>{p.status}</span>}
        </div>
        {p?.bio && <p className={`mt-3 whitespace-pre-wrap text-[15px] leading-relaxed ${dark ? "text-white/85" : "text-black/75"}`}>{p.bio}</p>}
      </div>
    </div>
  );
}

/** แผ่นเลื่อนขึ้นจากล่าง */
export function Sheet({ onClose, children }: { onClose: () => void; children: React.ReactNode }) {
  useEffect(() => {
    const k = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [onClose]);
  return (
    <div className="fixed inset-0 z-40 flex items-end justify-center bg-black/45" onClick={onClose}>
      <div
        className="sheet-up max-h-[92dvh] w-full max-w-md overflow-y-auto rounded-t-[32px] bg-[#EDF2DF] px-4 pt-3 pb-[calc(1.25rem+env(safe-area-inset-bottom))]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mx-auto mb-3 h-1.5 w-12 rounded-full bg-black/15" />
        {children}
      </div>
    </div>
  );
}

/** แต่งโปรไฟล์ */
export function ProfileEditor({ start, myPhoto, myClass, onClose }: { start: Profile; myPhoto: string | null; myClass: string | null; onClose: () => void }) {
  const [d, setD] = useState<ProfileDraft>({ ...start, photo: start.photo ?? myPhoto });
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const set = (patch: Partial<ProfileDraft>) => setD((c) => ({ ...c, ...patch }));
  const preview: Profile = { ...d, id: start.id };

  const save = async () => {
    setBusy(true);
    setErr(null);
    try {
      await getBackend().saveProfile(d);
      window.dispatchEvent(new Event(PROFILE_CHANGED));
      onClose();
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const choices: string[] = [...(d.photo ? ["photo"] : []), ...AVATARS];

  return (
    <Sheet onClose={onClose}>
      <div className="mb-3 flex items-center justify-between">
        <button onClick={onClose} className="h-10 rounded-full px-4 font-semibold text-black/55">
          ยกเลิก
        </button>
        <button onClick={save} disabled={busy} className="h-10 rounded-full bg-[#141414] px-5 font-semibold text-[#B5D45B] disabled:opacity-40">
          บันทึก
        </button>
      </div>

      <ProfileCard p={preview} />

      <Section icon="person">
        <input
          value={d.name ?? ""}
          onChange={(e) => set({ name: e.target.value })}
          maxLength={24}
          placeholder="ชื่อที่โชว์"
          className="h-12 w-full rounded-full bg-white px-4 text-[16px] font-semibold outline-none"
        />
        <input
          value={d.status ?? ""}
          onChange={(e) => set({ status: e.target.value })}
          maxLength={40}
          placeholder="สถานะ เช่น 🎧 ฟังเพลงอยู่"
          className="mt-2 h-12 w-full rounded-full bg-white px-4 text-[16px] outline-none"
        />
        <textarea
          value={d.bio ?? ""}
          onChange={(e) => set({ bio: e.target.value })}
          maxLength={160}
          rows={3}
          placeholder="แนะนำตัว"
          className="mt-2 w-full resize-none rounded-[22px] bg-white px-4 py-3 text-[16px] outline-none"
        />
      </Section>

      <Section icon="person" title="รูป">
        <div className="grid grid-cols-6 gap-2">
          {choices.map((a) => (
            <button
              key={a}
              onClick={() => set({ avatar: a })}
              aria-label={a}
              className={`press flex aspect-square items-center justify-center rounded-2xl ${d.avatar === a ? "bg-[#141414]" : "bg-white"}`}
            >
              <Avatar p={{ avatar: a, photo: d.photo, theme: d.theme, frame: "none" }} size={40} />
            </button>
          ))}
        </div>
      </Section>

      <Section icon="sun" title="ธีม">
        <div className="grid grid-cols-8 gap-2">
          {THEME_KEYS.map((k) => (
            <button
              key={k}
              onClick={() => set({ theme: k })}
              aria-label={k}
              className={`press aspect-square rounded-full ${d.theme === k ? "ring-[3px] ring-[#141414] ring-offset-2 ring-offset-[#EDF2DF]" : ""}`}
              style={themeBg(k)}
            />
          ))}
        </div>
      </Section>

      <Section icon="check" title="กรอบ">
        <div className="grid grid-cols-6 gap-2">
          {FRAMES.map((f) => (
            <button
              key={f}
              onClick={() => set({ frame: f })}
              aria-label={f}
              className={`press flex aspect-square items-center justify-center rounded-2xl ${d.frame === f ? "bg-[#141414]" : "bg-white"}`}
            >
              <Avatar p={{ avatar: d.avatar, photo: d.photo, theme: d.theme, frame: f }} size={38} />
            </button>
          ))}
        </div>
      </Section>

      {myClass && (
        <button
          onClick={() => set({ cls: d.cls ? null : myClass })}
          className={`press mt-4 flex h-12 w-full items-center justify-between rounded-full px-5 font-semibold ${d.cls ? "bg-[#141414] text-white" : "bg-white"}`}
        >
          <span>โชว์ ม.{myClass}</span>
          <span className={`h-6 w-11 rounded-full p-0.5 ${d.cls ? "bg-[#B5D45B]" : "bg-black/15"}`}>
            <span className={`block h-5 w-5 rounded-full bg-white transition-transform ${d.cls ? "translate-x-5" : ""}`} />
          </span>
        </button>
      )}
      {err && <p className="mt-3 text-center text-sm">{err}</p>}
    </Sheet>
  );
}

function Section({ title, children }: { icon: string; title?: string; children: React.ReactNode }) {
  return (
    <div className="mt-5">
      {title && <p className="mb-2 px-1 text-xs font-semibold text-black/45">{title}</p>}
      {children}
    </div>
  );
}

/** โหลดโปรไฟล์หลายคน + เก็บไว้ใช้ซ้ำ */
const cache = new Map<string, Profile | null>();
export function useProfiles(ids: string[]) {
  const key = [...new Set(ids)].sort().join(",");
  const [ver, bump] = useState(0);
  useEffect(() => {
    const need = key.split(",").filter((i) => i && !cache.has(i));
    if (!need.length) return;
    need.forEach((i) => cache.set(i, null));
    getBackend()
      .getProfiles(need)
      .then((ps) => {
        ps.forEach((p) => cache.set(p.id, p));
        bump((n) => n + 1);
      })
      .catch(() => need.forEach((i) => cache.delete(i)));
  }, [key, ver]);
  useEffect(() => {
    const clear = () => {
      cache.clear();
      bump((n) => n + 1);
    };
    window.addEventListener(PROFILE_CHANGED, clear);
    return () => window.removeEventListener(PROFILE_CHANGED, clear);
  }, []);
  return (id: string) => cache.get(id) ?? null;
}
