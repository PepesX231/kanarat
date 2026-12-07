"use client";

import { useState } from "react";
import { DAY_NAMES, periodIndexAt, periodLabel, subjectName, TIMETABLE, type ClassTimetable } from "@/lib/timetable";
import { SubjectIcon, subjectKey, SUBJECT } from "./art";

export const SHORT_DAY = ["จ", "อ", "พ", "พฤ", "ศ"];

/** แถบเลือกวัน ใช้ซ้ำหลายหน้า: ปุ่มเม็ดยาในราง วันที่เลือกเป็นสีดำ วันนี้มีจุดเหลือง */
export function DayStrip({ day, today, onPick }: { day: number; today?: number; onPick: (d: number) => void }) {
  return (
    <div className="grid grid-cols-5 gap-1 rounded-full bg-white p-1" role="tablist">
      {SHORT_DAY.map((d, i) => (
        <button
          key={d}
          role="tab"
          aria-selected={day === i}
          aria-label={`วัน${DAY_NAMES[i]}`}
          onClick={() => onPick(i)}
          className={`press relative h-11 rounded-full text-[15px] font-bold transition-colors ${day === i ? "bg-[#141414] text-white" : "text-black/70"}`}
        >
          {d}
          {today === i && <i className="absolute right-2.5 top-2 h-2 w-2 rounded-full bg-[#B5D45B]" aria-label="วันนี้" />}
        </button>
      ))}
    </div>
  );
}

/** ตารางทั้งวัน: เวลาอยู่คอลัมน์ซ้าย ชื่อวิชาตัวโต ห้องเป็นป้ายดำด้านขวา คาบที่ผ่านแล้วจางลง คาบตอนนี้มีแถบเวลา */
export default function WeekView({ cls, now }: { cls: ClassTimetable; now: { dayIndex: number; minutes: number } }) {
  const today = now.dayIndex;
  const [day, setDay] = useState(today <= 4 ? today : 0);
  const slots = cls.days[day]?.slots ?? [];
  const isToday = today === day;
  const current = isToday ? periodIndexAt(now.minutes) : -1;

  return (
    <section>
      <div className="mb-3 flex items-end justify-between px-1">
        <h2 className="font-hand text-[1.8rem] font-bold leading-none">ตาราง ม.{cls.id}</h2>
        {cls.homeroom && <p className="rounded-full bg-white px-3 py-1 text-xs font-semibold">ห้องประจำ {cls.homeroom}</p>}
      </div>
      <DayStrip day={day} today={today <= 4 ? today : undefined} onPick={setDay} />

      <ol className="mt-4 flex flex-col gap-2">
        {slots.map((s, i) => {
          if (!s) return null;
          const name = subjectName(s);
          const k = subjectKey(s, name);
          const [start, end] = TIMETABLE.periods[i]?.time.split("-") ?? [];
          const toMin = (t?: string) => (t ? Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5)) : 0);
          const on = i === current;
          const past = isToday && !on && toMin(end) <= now.minutes;

          if (s.type !== "class")
            return (
              <li key={i} className={`flex items-center gap-3 px-1 py-1 ${past ? "opacity-40" : ""}`}>
                <span className="w-12 shrink-0 text-right text-xs font-semibold tabular-nums text-black/50">{start}</span>
                <span className="h-px flex-1 bg-black/15" />
                <span className="rounded-full px-3 py-1 text-xs font-semibold" style={{ background: SUBJECT[k].soft }}>
                  {name}
                </span>
                <span className="h-px w-4 bg-black/15" />
              </li>
            );

          const teacher = s.teacher && s.teacher !== "ที่ปรึกษา" ? s.teacher : null;
          const progress = on ? Math.min(1, Math.max(0, (now.minutes - toMin(start)) / Math.max(1, toMin(end) - toMin(start)))) : 0;
          return (
            <li key={i} className={`flex items-stretch gap-3 ${past ? "opacity-45" : ""}`}>
              <div className="flex w-12 shrink-0 flex-col items-end pt-3">
                <b className="text-[15px] leading-none tabular-nums">{start}</b>
                <span className="mt-1 text-[11px] tabular-nums text-black/45">{end}</span>
              </div>
              <div
                className={`relative min-w-0 flex-1 overflow-hidden rounded-[22px] p-3 pl-3.5 ${on ? "bg-[#141414] text-white" : "bg-white"}`}
              >
                <div className="flex items-center gap-3">
                  <span className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl ${on ? "bg-white" : "bg-[#EDF2DF]"}`}>
                    <SubjectIcon k={k} className="h-9 w-9" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className={`text-[11px] font-semibold ${on ? "text-[#B5D45B]" : "text-black/50"}`}>
                      {on ? "ตอนนี้" : periodLabel(i)}
                      {s.code ? `  ${s.code}` : ""}
                    </p>
                    <p className="text-[17px] font-bold leading-tight">{name}</p>
                    {teacher && <p className={`truncate text-[13px] ${on ? "text-white/65" : "text-black/60"}`}>{teacher}</p>}
                  </div>
                  {s.room && (
                    <span className={`flex min-w-14 shrink-0 flex-col items-center rounded-2xl px-2.5 py-1.5 ${on ? "bg-[#B5D45B] text-[#141414]" : "bg-[#141414] text-white"}`}>
                      <span className="text-[10px] leading-none opacity-60">ห้อง</span>
                      <b className="text-lg leading-tight tabular-nums">{s.room}</b>
                    </span>
                  )}
                </div>
                {on && (
                  <div className="mt-2.5 h-1.5 overflow-hidden rounded-full bg-white/15" aria-hidden>
                    <div className="h-full rounded-full bg-[#B5D45B]" style={{ width: `${Math.round(progress * 100)}%` }} />
                  </div>
                )}
              </div>
            </li>
          );
        })}
      </ol>
      {cls.advisor && <p className="mt-4 px-1 text-xs text-black/50">ครูที่ปรึกษา {cls.advisor}</p>}
    </section>
  );
}
