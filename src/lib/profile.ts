// โปรไฟล์แบบ Discord: ฐานข้อมูลเก็บแค่ "ชื่อชุด" เว็บแปลงเป็นสี/ลายเอง
import type { ClayName } from "@/components/clay";

export type Profile = {
  id: string;
  name: string | null;
  status: string | null;
  bio: string | null;
  avatar: string; // "photo" = รูปจาก Google, นอกนั้นชื่อไอคอนดินปั้น
  photo: string | null;
  theme: string;
  frame: string;
  cls: string | null;
};

export type ProfileDraft = Omit<Profile, "id">;

/** ธีมโปรไฟล์: พื้นการ์ด 2 สี + สีชื่อ/กรอบ + ลาย */
export const THEMES: Record<string, { a: string; b: string; ink: string; accent: string; pattern: "dots" | "grid" | "waves" | "none" }> = {
  lime: { a: "#B5D45B", b: "#E3F39C", ink: "#141414", accent: "#7E9C2A", pattern: "dots" },
  night: { a: "#141414", b: "#3A3D2E", ink: "#ffffff", accent: "#B5D45B", pattern: "grid" },
  sky: { a: "#4E9BD4", b: "#D6EEFF", ink: "#0B2A40", accent: "#2E7DBA", pattern: "waves" },
  peach: { a: "#FF9A6B", b: "#FFE3D1", ink: "#3D1A0A", accent: "#E8703E", pattern: "dots" },
  grape: { a: "#7C5CE8", b: "#DCD2FF", ink: "#1E1240", accent: "#6A48DD", pattern: "grid" },
  mint: { a: "#3FC79A", b: "#D2F5E8", ink: "#0A3326", accent: "#22A57A", pattern: "waves" },
  sun: { a: "#FFC93C", b: "#FFF4C2", ink: "#3D2E00", accent: "#D99A00", pattern: "dots" },
  rose: { a: "#FF5C8A", b: "#FFD6E2", ink: "#40101E", accent: "#E63E6D", pattern: "waves" },
};
export const THEME_KEYS = Object.keys(THEMES);
export const theme = (k: string | null | undefined) => THEMES[k ?? ""] ?? THEMES.lime;

/** กรอบรูปโปรไฟล์ */
export const FRAMES = ["none", "ring", "double", "glow", "spin", "dash"] as const;
export type Frame = (typeof FRAMES)[number];

/** ไอคอนที่เลือกเป็นรูปโปรไฟล์ได้ */
export const AVATARS: ClayName[] = ["star", "ghost", "crown", "heart", "trophy", "moon", "sun", "bubble", "math", "sci", "art", "pe", "eng", "ferry", "umbrella", "key"];

export function emptyProfile(id: string, name: string, photo: string | null): Profile {
  return { id, name, status: null, bio: null, avatar: photo ? "photo" : "star", photo, theme: "lime", frame: "ring", cls: null };
}

export function cleanDraft(d: ProfileDraft): ProfileDraft {
  const t = (s: string | null, n: number) => {
    const v = (s ?? "").replace(/\s+/g, " ").trim().slice(0, n);
    return v || null;
  };
  return {
    name: t(d.name, 24),
    status: t(d.status, 40),
    bio: d.bio ? d.bio.trim().slice(0, 160) || null : null,
    avatar: d.avatar === "photo" || (AVATARS as string[]).includes(d.avatar) ? d.avatar : "star",
    photo: d.photo && /^https:\/\/lh[0-9]\.googleusercontent\.com\/[A-Za-z0-9_\-/=.]+$/.test(d.photo) ? d.photo : null,
    theme: THEMES[d.theme] ? d.theme : "lime",
    frame: (FRAMES as readonly string[]).includes(d.frame) ? d.frame : "ring",
    cls: d.cls && /^[1-6]\/[0-9]{1,2}$/.test(d.cls) ? d.cls : null,
  };
}
