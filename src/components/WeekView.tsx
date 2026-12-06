"use client";

import { useState } from "react";
import { DAY_NAMES, periodIndexAt, subjectName, TIMETABLE, type ClassTimetable } from "@/lib/timetable";

export const SHORT_DAY = ["จ", "อ", "พ", "พฤ", "ศ"];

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
          className={`relative h-10 flex-1 rounded-full text-sm font-semibold transition-colors ${
            day === i ? "bg-black text-white" : "bg-mist text-black/70"
          }`}
        >
          {d}
          {today === i && day !== i && <i className="absolute bottom-1 left-1/2 h-1 w-1 -translate-x-1/2 rounded-full bg-black" />}
        </button>
      ))}
    </div>
  );
}

export default function WeekView({ cls, now }: { cls: ClassTimetable; now: { dayIndex: number; minutes: number } }) {
  const today = now.dayIndex;
  const [day, setDay] = useState(today <= 4 ? today : 0);
  const slots = cls.days[day]?.slots ?? [];
  const current = today === day ? periodIndexAt(now.minutes) : -1;

  return (
    <section>
      <div className="mb-3 flex items-baseline justify-between px-1">
        <h2 className="font-hand text-2xl">ตาราง ม.{cls.id}</h2>
        {cls.homeroom && <p className="text-xs text-black/50">ห้องประจำ {cls.homeroom}</p>}
      </div>
      <DayStrip day={day} today={today <= 4 ? today : undefined} onPick={setDay} />

      <ol className="mt-3">
        {slots.map((s, i) => {
          if (!s) return null;
          const isClass = s.type === "class";
          const on = i === current;
          return (
            <li
              key={i}
              className={`flex items-center gap-3 border-b border-black/10 px-1 py-2.5 last:border-0 ${on ? "-mx-1 rounded-2xl border-transparent bg-black px-3 text-white" : ""}`}
            >
              <span className={`w-11 shrink-0 text-xs tabular-nums ${on ? "text-white/70" : "text-black/45"}`}>
                {TIMETABLE.periods[i]?.time.split("-")[0]}
              </span>
              <div className="min-w-0 flex-1">
                <p className={`truncate text-[15px] ${isClass ? "font-semibold" : on ? "" : "text-black/45"}`}>{subjectName(s)}</p>
                {isClass && s.teacher && s.teacher !== "ที่ปรึกษา" && (
                  <p className={`truncate text-xs ${on ? "text-white/70" : "text-black/45"}`}>{s.teacher}</p>
                )}
              </div>
              {isClass && s.room && <span className="shrink-0 text-[15px] font-bold tabular-nums">{s.room}</span>}
            </li>
          );
        })}
      </ol>
      {cls.advisor && <p className="mt-2 px-1 text-xs text-black/45">ครูที่ปรึกษา {cls.advisor}</p>}
    </section>
  );
}
