"use client";

import { DAY_NAMES, nowInfo, periodLabel, subjectName, type ClassTimetable, type Slot } from "@/lib/timetable";
import { Card, Mascot, SubjectArt, subjectKey, SUBJECT } from "./art";
import { Icon } from "./ink";

// ชื่อวิชาภาษาไทยตัดคำกลางคำไม่ได้ (เช่น "วิทยาศาสตร์") เลยย่อตัวหนังสือตามคำที่ยาวที่สุดให้พอดีบรรทัด
const MARKS = /[ัิ-ฺ็-๎]/g;
function titleSize(title: string) {
  const words = [...new Intl.Segmenter("th", { granularity: "word" }).segment(title)].map((w) => w.segment);
  const longest = Math.max(1, ...words.map((w) => w.replace(MARKS, "").length));
  return longest <= 8 ? "2.4rem" : `${Math.max(1.5, (2.4 * 7.8) / longest).toFixed(2)}rem`;
}

export function fmtMin(min: number) {
  return `${String(Math.floor(min / 60)).padStart(2, "0")}.${String(min % 60).padStart(2, "0")}`;
}

function where(s: Slot | null | undefined) {
  if (!s || s.type !== "class") return null;
  return [s.room && `ห้อง ${s.room}`, s.teacher && s.teacher !== "ที่ปรึกษา" ? s.teacher : null].filter(Boolean).join(" · ");
}

/** หัวหน้า "วันนี้": การ์ดสีประจำวิชา + มาสคอตถือของของวิชานั้น บอกว่าตอนนี้เรียนอะไร ที่ไหน อีกกี่นาที */
export default function NowCard({ cls, now }: { cls: ClassTimetable; now: { dayIndex: number; minutes: number } }) {
  const info = nowInfo(cls, now);

  let kicker = "";
  let title = "";
  let sub: string | null = null;
  let slot: Slot = null;
  let next: { time: string; name: string; room?: string | null } | null = null;

  if (info.state === "class") {
    kicker = `${periodLabel(info.current.periodIndex)} · เหลือ ${info.minutesLeft} นาที`;
    slot = info.current.slot;
    title = subjectName(slot);
    sub = where(slot);
    if (info.next) next = { time: fmtMin(info.next.start), name: subjectName(info.next.slot), room: info.next.slot?.type === "class" ? info.next.slot.room : null };
  } else if (info.state === "between") {
    kicker = `คาบต่อไป · อีก ${info.minutesUntil} นาที`;
    slot = info.next.slot;
    title = subjectName(slot);
    sub = where(slot);
  } else {
    kicker = info.state === "done" ? "เลิกเรียนแล้ว" : "วันหยุด";
    if (info.nextDay) {
      const tomorrow = info.nextDay.dayIndex === (now.dayIndex + 1) % 7;
      title = `${tomorrow ? "พรุ่งนี้" : `วัน${DAY_NAMES[info.nextDay.dayIndex]}`} ${fmtMin(info.nextDay.first.start)}`;
      sub = `คาบแรก: ${subjectName(cls.days[info.nextDay.dayIndex]?.slots.find((s) => s?.type === "class") ?? null)}`;
    } else title = "พักผ่อน";
  }

  const sleepy = info.state === "done" || info.state === "weekend";
  const k = sleepy ? "home" : subjectKey(slot, title);
  const color = sleepy ? "#B9A2FF" : SUBJECT[k].color;

  return (
    <Card color={color} topo className="min-h-[230px] p-5 pr-[42%]">
      <p className="relative inline-flex items-center gap-1.5 rounded-full bg-black px-3 py-1 text-xs font-semibold text-white">
        <Icon name="clock" size={14} />
        {kicker}
      </p>
      <h1 className="relative mt-2 font-hand leading-[1.05] break-words" style={{ fontSize: titleSize(title) }}>
        {title}
      </h1>
      {sub && <p className="relative mt-1.5 text-[15px] font-semibold">{sub}</p>}
      {next && (
        <p className="relative z-10 mt-4 inline-flex max-w-[150%] items-center gap-2 rounded-full border-2 border-black bg-white px-3 py-1 text-sm">
          <span className="whitespace-nowrap text-black/50">ต่อไป</span>
          <b className="whitespace-nowrap tabular-nums">{next.time}</b>
          <span className="truncate">{next.name}</span>
          {next.room && <b>{next.room}</b>}
        </p>
      )}
      {!cls.verified && <p className="relative mt-3 text-xs font-semibold">ตารางห้องนี้อ่านได้ไม่ครบ เช็กกับตารางจริงด้วย</p>}
      <Mascot
        pose={sleepy ? "sit" : "hold"}
        mood={sleepy ? "o" : "smile"}
        holding={sleepy ? undefined : <SubjectArt k={k} />}
        className="pointer-events-none absolute -bottom-2 -right-3 w-[50%] max-w-60"
      />
    </Card>
  );
}
