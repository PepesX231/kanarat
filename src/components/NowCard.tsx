"use client";

import { DAY_NAMES, nowInfo, periodLabel, subjectName, type ClassTimetable, type Slot } from "@/lib/timetable";
import { Doodle, Icon, Poster } from "./ink";

function fmt(min: number) {
  return `${String(Math.floor(min / 60)).padStart(2, "0")}.${String(min % 60).padStart(2, "0")}`;
}

function where(s: Slot | null | undefined) {
  if (!s || s.type !== "class") return null;
  return [s.room && `ห้อง ${s.room}`, s.teacher && s.teacher !== "ที่ปรึกษา" ? s.teacher : null].filter(Boolean).join(" · ");
}

/** หัวหน้า "วันนี้": โปสเตอร์คอรัล บอกแค่ตอนนี้เรียนอะไร ที่ไหน อีกกี่นาที */
export default function NowCard({ cls, now }: { cls: ClassTimetable; now: { dayIndex: number; minutes: number } }) {
  const info = nowInfo(cls, now);

  let kicker = "";
  let title = "";
  let sub: string | null = null;
  let next: { time: string; name: string; room?: string | null } | null = null;

  if (info.state === "class") {
    kicker = `${periodLabel(info.current.periodIndex)} · อีก ${info.minutesLeft} นาที`;
    title = subjectName(info.current.slot);
    sub = where(info.current.slot);
    if (info.next) next = { time: fmt(info.next.start), name: subjectName(info.next.slot), room: info.next.slot?.type === "class" ? info.next.slot.room : null };
  } else if (info.state === "between") {
    kicker = `อีก ${info.minutesUntil} นาที`;
    title = subjectName(info.next.slot);
    sub = where(info.next.slot);
  } else {
    kicker = info.state === "done" ? "เลิกเรียนแล้ว" : "วันหยุด";
    if (info.nextDay) {
      const tomorrow = info.nextDay.dayIndex === (now.dayIndex + 1) % 7;
      title = `${tomorrow ? "พรุ่งนี้" : `วัน${DAY_NAMES[info.nextDay.dayIndex]}`} ${fmt(info.nextDay.first.start)}`;
      sub = subjectName(cls.days[info.nextDay.dayIndex]?.slots.find((s) => s?.type === "class") ?? null);
    } else title = "พักผ่อน";
  }

  const sleepy = info.state === "done" || info.state === "weekend";
  return (
    <Poster character={<Doodle hair="bob" glasses mouth={sleepy ? "flat" : "smile"} />}>
      <p className="flex items-center gap-1.5 text-sm font-semibold">
        <Icon name="clock" size={16} />
        {kicker}
      </p>
      <h1 className="mt-1 font-hand text-[2.6rem] leading-[1.05] break-words">{title}</h1>
      {sub && <p className="mt-1.5 text-[15px] font-semibold">{sub}</p>}
      {next && (
        <p className="mt-4 inline-flex max-w-full items-center gap-2 rounded-full bg-white px-3 py-1.5 text-sm">
          <b className="tabular-nums">{next.time}</b>
          <span className="truncate">{next.name}</span>
          {next.room && <b>{next.room}</b>}
        </p>
      )}
      {!cls.verified && <p className="mt-3 text-xs font-semibold">ตารางห้องนี้อ่านได้ไม่ครบ เช็กกับตารางจริงด้วย</p>}
    </Poster>
  );
}
