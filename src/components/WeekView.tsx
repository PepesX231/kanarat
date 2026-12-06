"use client";

import { useState } from "react";
import { DAY_NAMES, periodIndexAt, subjectName, TIMETABLE, type ClassTimetable } from "@/lib/timetable";

const TONE: Record<string, string> = {
  ท: "border-l-rose-400",
  ค: "border-l-blue-500",
  ว: "border-l-emerald-500",
  ส: "border-l-amber-500",
  พ: "border-l-orange-500",
  ศ: "border-l-fuchsia-500",
  ง: "border-l-lime-600",
  อ: "border-l-indigo-500",
  จ: "border-l-red-500",
  ญ: "border-l-pink-500",
  ก: "border-l-slate-400",
};

const SHORT_DAY = ["จ.", "อ.", "พ.", "พฤ.", "ศ."];

export default function WeekView({ cls, now }: { cls: ClassTimetable; now: { dayIndex: number; minutes: number } }) {
  const today = now.dayIndex;
  const [day, setDay] = useState(today <= 4 ? today : 0);
  const slots = cls.days[day]?.slots ?? [];
  const current = today === day ? periodIndexAt(now.minutes) : -1;

  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-4">
      <div className="flex items-baseline justify-between">
        <h2 className="text-lg font-bold">ตารางเรียน ม.{cls.id}</h2>
        {cls.homeroom && <p className="text-xs text-slate-500">ห้องประจำ {cls.homeroom}</p>}
      </div>
      {cls.advisor && <p className="text-xs text-slate-500">ครูที่ปรึกษา {cls.advisor}</p>}

      <div className="mt-3 grid grid-cols-5 gap-1">
        {DAY_NAMES.map((d, i) => (
          <button
            key={d}
            onClick={() => setDay(i)}
            aria-label={`วัน${d}`}
            className={`rounded-lg py-2 text-xs font-semibold ${
              day === i ? "bg-blue-900 text-white" : i === today ? "bg-blue-50 text-blue-900" : "bg-slate-100"
            }`}
          >
            {SHORT_DAY[i]}
          </button>
        ))}
      </div>

      <ol className="mt-3 flex flex-col gap-1.5">
        {slots.map((s, i) => {
          if (!s) return null;
          const time = TIMETABLE.periods[i]?.time.replace("-", "–");
          const isClass = s.type === "class";
          return (
            <li
              key={i}
              className={`flex gap-3 rounded-xl border-l-4 px-3 py-2 ${
                isClass ? (TONE[s.code?.[0] ?? ""] ?? "border-l-slate-300") : "border-l-transparent"
              } ${i === current ? "bg-blue-50 ring-2 ring-blue-900" : isClass ? "bg-slate-50" : ""}`}
            >
              <span className="w-[4.6rem] shrink-0 pt-0.5 font-mono text-[11px] text-slate-500">{time}</span>
              <div className="min-w-0 flex-1">
                <p className={`text-sm ${isClass ? "font-semibold" : "text-slate-500"}`}>{subjectName(s)}</p>
                {isClass && (
                  <p className="truncate text-xs text-slate-500">
                    {[s.code, s.teacher !== "ที่ปรึกษา" ? s.teacher : null].filter(Boolean).join(" · ")}
                  </p>
                )}
              </div>
              {isClass && s.room && <span className="shrink-0 self-center text-sm font-bold">{s.room}</span>}
            </li>
          );
        })}
      </ol>
    </section>
  );
}
