"use client";

import { useState } from "react";
import { DAY_NAMES, periodIndexAt, subjectName, TIMETABLE, type ClassTimetable } from "@/lib/timetable";
import { SubjectArt, subjectKey, SUBJECT } from "./art";

export const SHORT_DAY = ["จ", "อ", "พ", "พฤ", "ศ"];
// สีประจำวันแบบไทย
const DAY_COLOR = ["#FFE066", "#FF9DB8", "#7DDC8B", "#FF9354", "#7DB3FF"];

/** แถบเลือกวัน ใช้ซ้ำหลายหน้า */
export function DayStrip({ day, today, onPick }: { day: number; today?: number; onPick: (d: number) => void }) {
  return (
    <div className="flex gap-1.5" role="tablist">
      {SHORT_DAY.map((d, i) => (
        <button
          key={d}
          role="tab"
          aria-selected={day === i}
          aria-label={`วัน${DAY_NAMES[i]}`}
          onClick={() => onPick(i)}
          className={`relative h-11 flex-1 rounded-2xl border-2 border-black text-sm font-bold transition-transform ${
            day === i ? "-translate-y-0.5 shadow-[3px_3px_0_#000]" : "bg-white"
          }`}
          style={day === i ? { background: DAY_COLOR[i] } : undefined}
        >
          {d}
          {today === i && <i className="absolute -top-1.5 left-1/2 -translate-x-1/2 rounded-full bg-black px-1.5 text-[9px] font-bold leading-4 text-white">วันนี้</i>}
        </button>
      ))}
    </div>
  );
}

/** ตารางทั้งวัน: การ์ดสีตามวิชา มีรูปของประจำวิชา ไม่มีเส้นคั่น */
export default function WeekView({ cls, now }: { cls: ClassTimetable; now: { dayIndex: number; minutes: number } }) {
  const today = now.dayIndex;
  const [day, setDay] = useState(today <= 4 ? today : 0);
  const slots = cls.days[day]?.slots ?? [];
  const current = today === day ? periodIndexAt(now.minutes) : -1;

  return (
    <section>
      <div className="mb-3 flex items-end justify-between px-1">
        <h2 className="font-hand text-[1.7rem] leading-none">ตาราง ม.{cls.id}</h2>
        {cls.homeroom && <p className="rounded-full bg-black px-2.5 py-0.5 text-xs font-semibold text-white">ห้องประจำ {cls.homeroom}</p>}
      </div>
      <DayStrip day={day} today={today <= 4 ? today : undefined} onPick={setDay} />

      <ol className="mt-4 flex flex-col gap-2.5">
        {slots.map((s, i) => {
          if (!s) return null;
          const name = subjectName(s);
          const k = subjectKey(s, name);
          const isClass = s.type === "class";
          const on = i === current;
          const time = TIMETABLE.periods[i]?.time.split("-") ?? [];
          if (!isClass)
            return (
              <li key={i} className={`relative flex items-center gap-3 rounded-2xl px-3 py-2 ${on ? "border-[3px] border-black shadow-[3px_3px_0_#000]" : ""}`} style={{ background: `${SUBJECT[k].color}66` }}>
                <svg viewBox="0 0 100 100" className="h-7 w-7 shrink-0" aria-hidden>
                  <SubjectArt k={k} />
                </svg>
                <span className="text-sm font-semibold">{name}</span>
                <span className="ml-auto text-xs tabular-nums text-black/55">{time[0]}</span>
                {on && <Now />}
              </li>
            );
          return (
            <li
              key={i}
              className={`relative flex items-center gap-3 rounded-[22px] border-[3px] border-black p-2.5 pr-3 ${on ? "-mx-1 shadow-[5px_5px_0_#000]" : ""}`}
              style={{ background: SUBJECT[k].color }}
            >
              <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl border-2 border-black bg-white">
                <svg viewBox="0 0 100 100" className="h-10 w-10" aria-hidden>
                  <SubjectArt k={k} />
                </svg>
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-xs font-semibold tabular-nums text-black/60">
                  {time[0]}–{time[1]}
                </p>
                <p className="truncate text-base font-bold leading-snug">{name}</p>
                {s.teacher && s.teacher !== "ที่ปรึกษา" && <p className="truncate text-xs text-black/65">{s.teacher}</p>}
              </div>
              {s.room && (
                <span className="flex shrink-0 flex-col items-center rounded-xl bg-black px-2.5 py-1 text-white">
                  <span className="text-[9px] leading-none text-white/60">ห้อง</span>
                  <b className="text-base leading-tight tabular-nums">{s.room}</b>
                </span>
              )}
              {on && <Now />}
            </li>
          );
        })}
      </ol>
      {cls.advisor && <p className="mt-3 px-1 text-xs text-black/50">ครูที่ปรึกษา {cls.advisor}</p>}
    </section>
  );
}

function Now() {
  return <span className="absolute -right-2 -top-3 rotate-6 rounded-full border-2 border-black bg-white px-2 text-[11px] font-bold">ตอนนี้</span>;
}
