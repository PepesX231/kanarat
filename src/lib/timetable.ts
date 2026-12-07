import data from "@/data/timetable.json";

export type Slot =
  | null
  | { period: string; type: "lunch" }
  | { period: string; type: "homeroom" }
  | { period: string; type: "activity"; label: string }
  | { period: string; type: "class"; code: string | null; codeRaw?: string; teacher: string | null; room: string | null };

export type ClassTimetable = {
  id: string; // "4/3"
  program: string | null;
  homeroom: string | null;
  advisor: string | null;
  verified: boolean;
  days: { day: string; slots: Slot[] }[];
};

export type Timetable = {
  generatedAt: string;
  periods: { key: string; time: string }[];
  classes: ClassTimetable[];
  source?: { fileName: string | null; checkedAt: string };
};

export const TIMETABLE = data as unknown as Timetable;

export const DAY_NAMES = ["จันทร์", "อังคาร", "พุธ", "พฤหัสบดี", "ศุกร์"];

/** อักษรนำหน้ารหัสวิชา -> กลุ่มสาระ */
const SUBJECT_GROUP: Record<string, string> = {
  ท: "ภาษาไทย",
  ค: "คณิตศาสตร์",
  ว: "วิทยาศาสตร์",
  ส: "สังคมศึกษา",
  พ: "สุขศึกษา/พละ",
  ศ: "ศิลปะ",
  ง: "การงานอาชีพ",
  อ: "ภาษาอังกฤษ",
  จ: "ภาษาจีน",
  ญ: "ภาษาญี่ปุ่น",
  ฝ: "ภาษาฝรั่งเศส",
  ก: "กิจกรรม",
};

export function subjectName(slot: Slot): string {
  if (!slot) return "ว่าง";
  if (slot.type === "lunch") return "พักกลางวัน";
  if (slot.type === "homeroom") return "โฮมรูม / เช็คชื่อ";
  if (slot.type === "activity") return slot.label;
  if (!slot.code) return slot.codeRaw ?? "วิชา";
  if (slot.teacher === "ที่ปรึกษา") return "พบครูที่ปรึกษา";
  if (/^ก2\d90[4-9]/.test(slot.code) || /ลส|ยุวกาชาด|เนตร|ผู้บำเพ็ญ|รด/.test(slot.teacher ?? "")) return "ลูกเสือ / ยุวกาชาด";
  if (slot.code.startsWith("ก")) return "แนะแนว / กิจกรรม";
  return SUBJECT_GROUP[slot.code[0]] ?? "วิชา";
}

export function isPE(slot: Slot): boolean {
  return !!slot && slot.type === "class" && !!slot.code?.startsWith("พ") && /สนาม|โรงยิม|ยิม/.test(slot.room ?? "");
}

/* ------------------------------------------------------------------ */
/* เวลา                                                                */
/* ------------------------------------------------------------------ */

export function parseRange(time: string): [number, number] {
  const [a, b] = time.split("-");
  const toMin = (s: string) => {
    const [h, m] = s.split(".").map(Number);
    return h * 60 + m;
  };
  return [toMin(a), toMin(b)];
}

/** วัน (0=จันทร์ ... 6=อาทิตย์) และนาทีของวัน ตามเวลาไทย */
export function bangkokNow(now = new Date()): { dayIndex: number; minutes: number } {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: "Asia/Bangkok",
    weekday: "short",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(now);
  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? "";
  const dayIndex = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].indexOf(get("weekday"));
  return { dayIndex, minutes: Number(get("hour")) * 60 + Number(get("minute")) };
}

export type Moment = {
  dayIndex: number;
  periodIndex: number; // ตำแหน่งในตาราง
  slot: Slot;
  start: number;
  end: number;
};

/** คาบที่ไม่ว่าง เรียงตามเวลา ในวันนั้น */
function daySlots(cls: ClassTimetable, dayIndex: number): Moment[] {
  const day = cls.days[dayIndex];
  if (!day) return [];
  return day.slots
    .map((slot, i) => {
      const [start, end] = parseRange(TIMETABLE.periods[i]?.time ?? "00.00-00.00");
      return { dayIndex, periodIndex: i, slot, start, end };
    })
    .filter((m) => m.slot);
}

export type NowInfo =
  | { state: "class"; current: Moment; next: Moment | null; minutesLeft: number }
  | { state: "between"; next: Moment; minutesUntil: number }
  | { state: "done"; nextDay: { dayIndex: number; first: Moment } | null }
  | { state: "weekend"; nextDay: { dayIndex: number; first: Moment } | null };

function firstOfNextSchoolDay(cls: ClassTimetable, fromDay: number) {
  for (let k = 1; k <= 7; k++) {
    const d = (fromDay + k) % 7;
    if (d > 4) continue;
    const slots = daySlots(cls, d).filter((m) => m.slot?.type === "class" || m.slot?.type === "homeroom");
    if (slots.length) return { dayIndex: d, first: slots[0] };
  }
  return null;
}

export function nowInfo(cls: ClassTimetable, now = bangkokNow()): NowInfo {
  if (now.dayIndex > 4) return { state: "weekend", nextDay: firstOfNextSchoolDay(cls, now.dayIndex) };
  const slots = daySlots(cls, now.dayIndex);
  const cur = slots.find((m) => now.minutes >= m.start && now.minutes < m.end);
  if (cur) {
    const next = slots.find((m) => m.start >= cur.end) ?? null;
    return { state: "class", current: cur, next, minutesLeft: cur.end - now.minutes };
  }
  const next = slots.find((m) => m.start > now.minutes);
  if (next) return { state: "between", next, minutesUntil: next.start - now.minutes };
  return { state: "done", nextDay: firstOfNextSchoolDay(cls, now.dayIndex) };
}

export function periodLabel(index: number): string {
  const key = TIMETABLE.periods[index]?.key;
  if (key === "homeroom") return "โฮมรูม";
  if (key === "0") return "ช่วงเช้า";
  return `คาบ ${key}`;
}

/* ------------------------------------------------------------------ */
/* หาครู / ห้องว่าง                                                      */
/* ------------------------------------------------------------------ */

export type TeacherWhere = { classId: string; slot: Extract<Slot, { type: "class" }>; dayIndex: number; periodIndex: number };

export function allTeachers(): string[] {
  const set = new Set<string>();
  for (const c of TIMETABLE.classes)
    for (const d of c.days)
      for (const s of d.slots) if (s?.type === "class" && s.teacher?.startsWith("ครู")) set.add(s.teacher);
  return [...set].sort((a, b) => a.localeCompare(b, "th"));
}

export function teacherSchedule(teacher: string, dayIndex: number): TeacherWhere[] {
  const out: TeacherWhere[] = [];
  for (const c of TIMETABLE.classes) {
    c.days[dayIndex]?.slots.forEach((s, i) => {
      if (s?.type === "class" && s.teacher === teacher) out.push({ classId: c.id, slot: s, dayIndex, periodIndex: i });
    });
  }
  // คาบเดียวกันอาจสอนหลายห้องรวมกัน
  return out.sort((a, b) => a.periodIndex - b.periodIndex);
}

export function periodIndexAt(minutes: number): number {
  return TIMETABLE.periods.findIndex((p) => {
    const [s, e] = parseRange(p.time);
    return minutes >= s && minutes < e;
  });
}

let known: string[] | null = null;
/** เลขห้อง 3 หลักทั้งหมดที่มีจริง (ห้องประจำ + ห้องที่ใช้สอน ≥ 3 คาบต่อสัปดาห์ ตัดเลขที่ OCR อ่านพลาด) */
export function knownRooms(): string[] {
  if (known) return known;
  const uses = new Map<string, number>();
  const set = new Set<string>();
  for (const c of TIMETABLE.classes) {
    if (c.homeroom && /^\d{3}$/.test(c.homeroom)) set.add(c.homeroom);
    for (const d of c.days)
      for (const s of d.slots) if (s?.type === "class" && s.room && /^\d{3}$/.test(s.room)) uses.set(s.room, (uses.get(s.room) ?? 0) + 1);
  }
  for (const [r, n] of uses) if (n >= 3) set.add(r);
  known = [...set].sort();
  return known;
}

export type RoomUse = { classes: string[]; subject: string; teacher: string | null; kind: "class" | "homeroom" };

/** ตอนนั้นแต่ละห้องมีใครอยู่ เรียนอะไร */
export function roomUses(dayIndex: number, periodIndex: number): Map<string, RoomUse> {
  const out = new Map<string, RoomUse>();
  if (periodIndex < 0) return out;
  for (const c of TIMETABLE.classes) {
    const s = c.days[dayIndex]?.slots[periodIndex];
    if (s?.type === "class" && s.room) {
      const u = out.get(s.room);
      if (u) u.classes.push(c.id);
      else out.set(s.room, { classes: [c.id], subject: subjectName(s), teacher: s.teacher, kind: "class" });
    } else if (s && c.homeroom && !out.has(c.homeroom)) {
      out.set(c.homeroom, { classes: [c.id], subject: subjectName(s), teacher: null, kind: "homeroom" });
    }
  }
  return out;
}

/** ห้องเรียน (เลข 3 หลัก) ที่ไม่มีใครใช้ในคาบนั้น */
export function freeRooms(dayIndex: number, periodIndex: number): { building: string; rooms: string[] }[] {
  const uses = new Map<string, number>();
  const busy = new Set<string>();
  const homerooms = new Set<string>();
  for (const c of TIMETABLE.classes) {
    if (c.homeroom && /^\d{3}$/.test(c.homeroom)) homerooms.add(c.homeroom);
    for (const d of c.days)
      for (const s of d.slots)
        if (s?.type === "class" && s.room && /^\d{3}$/.test(s.room)) uses.set(s.room, (uses.get(s.room) ?? 0) + 1);
    const s = c.days[dayIndex]?.slots[periodIndex];
    if (s?.type === "class" && s.room) busy.add(s.room);
    // ห้องประจำที่นักเรียนนั่งอยู่ (โฮมรูม/กิจกรรม) ก็ไม่ว่าง
    if (s && s.type !== "class" && c.homeroom) busy.add(c.homeroom);
  }
  // เลขห้องที่โผล่แค่ครั้งสองครั้งทั้งสัปดาห์ มักเป็น OCR อ่านผิด ไม่นับ
  const all = new Set([...homerooms, ...[...uses].filter(([, n]) => n >= 3).map(([r]) => r)]);
  const free = [...all].filter((r) => !busy.has(r)).sort();
  const byBuilding = new Map<string, string[]>();
  for (const r of free) {
    const b = `ห้อง ${r[0]}xx`;
    byBuilding.set(b, [...(byBuilding.get(b) ?? []), r]);
  }
  return [...byBuilding.entries()].map(([building, rooms]) => ({ building, rooms }));
}

export function classIds(): { grade: number; rooms: number[] }[] {
  const by = new Map<number, number[]>();
  for (const c of TIMETABLE.classes) {
    const [g, r] = c.id.split("/").map(Number);
    by.set(g, [...(by.get(g) ?? []), r]);
  }
  return [...by.entries()].sort((a, b) => a[0] - b[0]).map(([grade, rooms]) => ({ grade, rooms: rooms.sort((a, b) => a - b) }));
}

export function findClass(id: string | null): ClassTimetable | null {
  return TIMETABLE.classes.find((c) => c.id === id) ?? null;
}
