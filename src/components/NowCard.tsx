"use client";

import { DAY_NAMES, nowInfo, periodLabel, subjectName, type ClassTimetable, type Slot } from "@/lib/timetable";
import { C, Card, Shapes, SubjectIcon, subjectKey, SUBJECT } from "./art";

// ชื่อวิชาภาษาไทยตัดคำกลางคำไม่ได้ เลยย่อตัวหนังสือตามคำที่ยาวที่สุดให้พอดีบรรทัด
const MARKS = /[ัิ-ฺ็-๎]/g;
function titleSize(title: string) {
  const words = [...new Intl.Segmenter("th", { granularity: "word" }).segment(title)].map((w) => w.segment);
  const longest = Math.max(1, ...words.map((w) => w.replace(MARKS, "").length));
  return longest <= 7 ? "2.5rem" : `${Math.max(1.5, (2.5 * 7) / longest).toFixed(2)}rem`;
}

export function fmtMin(min: number) {
  return `${String(Math.floor(min / 60)).padStart(2, "0")}.${String(min % 60).padStart(2, "0")}`;
}

function teacherOf(s: Slot | null | undefined) {
  return s?.type === "class" && s.teacher && s.teacher !== "ที่ปรึกษา" ? s.teacher : null;
}
function roomOf(s: Slot | null | undefined) {
  return s?.type === "class" ? s.room : null;
}

/** หัวหน้า "วันนี้": ตอนนี้เรียนอะไร ห้องไหน อีกกี่นาที (ห้องตัวโต แถบเวลาที่เหลือ) */
export default function NowCard({ cls, now }: { cls: ClassTimetable; now: { dayIndex: number; minutes: number } }) {
  const info = nowInfo(cls, now);

  const pills: string[] = [];
  let title = "";
  let slot: Slot = null;
  let progress: number | null = null;
  let next: { time: string; name: string; room?: string | null } | null = null;
  let sub: string | null = null;

  if (info.state === "class") {
    pills.push(periodLabel(info.current.periodIndex), `เหลือ ${info.minutesLeft} นาที`);
    slot = info.current.slot;
    title = subjectName(slot);
    progress = 1 - info.minutesLeft / Math.max(1, info.current.end - info.current.start);
    if (info.next) next = { time: fmtMin(info.next.start), name: subjectName(info.next.slot), room: roomOf(info.next.slot) };
  } else if (info.state === "between") {
    pills.push("คาบต่อไป", `อีก ${info.minutesUntil} นาที`);
    slot = info.next.slot;
    title = subjectName(slot);
  } else {
    pills.push(info.state === "done" ? "เลิกเรียนแล้ว" : "วันหยุด");
    if (info.nextDay) {
      const tomorrow = info.nextDay.dayIndex === (now.dayIndex + 1) % 7;
      title = `${tomorrow ? "พรุ่งนี้" : `วัน${DAY_NAMES[info.nextDay.dayIndex]}`} ${fmtMin(info.nextDay.first.start)}`;
      sub = `คาบแรก ${subjectName(cls.days[info.nextDay.dayIndex]?.slots.find((s) => s?.type === "class") ?? null)}`;
    } else title = "พักผ่อน";
  }

  const sleepy = info.state === "done" || info.state === "weekend";
  const k = sleepy ? "home" : subjectKey(slot, title);
  const room = roomOf(slot);
  const teacher = teacherOf(slot);

  return (
    <Card color={sleepy ? SUBJECT.home.soft : SUBJECT[k].color} className="rise p-5">
      {sleepy ? (
        <Shapes variant={2} a={C.lilac} className="pointer-events-none absolute -right-2 -top-2 w-36" />
      ) : (
        <span className="pointer-events-none absolute right-4 top-4 flex h-[84px] w-[84px] items-center justify-center rounded-[24px] bg-white">
          <SubjectIcon k={k} className="h-14 w-14" />
        </span>
      )}

      <div className="relative flex flex-wrap gap-1.5 pr-24">
        {pills.map((p) => (
          <span key={p} className="inline-flex h-8 items-center rounded-full bg-[#1D1D1F] px-3.5 text-sm font-semibold text-white">
            {p}
          </span>
        ))}
      </div>

      <h1 className="relative mt-4 pr-20 font-hand font-bold leading-[1.08]" style={{ fontSize: titleSize(title) }}>
        {title}
      </h1>
      {sub && <p className="relative mt-1 text-base font-semibold">{sub}</p>}

      {(room || teacher) && (
        <div className="relative mt-4 flex items-end gap-3">
          {room && (
            <div className="rounded-[20px] bg-[#1D1D1F] px-4 py-2 text-white">
              <p className="text-xs text-white/60">ห้อง</p>
              <p className="font-hand text-[2rem] font-bold leading-none tabular-nums">{room}</p>
            </div>
          )}
          {teacher && <p className="pb-1 text-[15px] font-semibold leading-snug">{teacher}</p>}
        </div>
      )}

      {progress !== null && (
        <div className="relative mt-5 h-3 overflow-hidden rounded-full bg-black/15" aria-hidden>
          <div className="h-full rounded-full bg-[#1D1D1F]" style={{ width: `${Math.round(progress * 100)}%` }} />
        </div>
      )}

      {next && (
        <div className="relative mt-3 flex items-center gap-3 rounded-[20px] bg-white/75 px-4 py-3">
          <span className="text-xs font-semibold text-black/50">ต่อไป</span>
          <b className="tabular-nums">{next.time}</b>
          <span className="min-w-0 flex-1 truncate font-semibold">{next.name}</span>
          {next.room && <b className="rounded-full bg-[#1D1D1F] px-2.5 py-0.5 text-sm text-white tabular-nums">{next.room}</b>}
        </div>
      )}
      {!cls.verified && <p className="relative mt-3 text-xs font-semibold">ตารางห้องนี้อ่านได้ไม่ครบ เช็กกับตารางจริงด้วย</p>}
    </Card>
  );
}
