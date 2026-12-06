"use client";

import { useState } from "react";
import { DAY_NAMES, freeRooms, periodIndexAt, TIMETABLE } from "@/lib/timetable";

// คาบเรียนปกติ 1-10 (ตำแหน่ง 2..11 ในตาราง)
const PERIODS = TIMETABLE.periods.map((p, i) => ({ ...p, i })).filter((p) => /^\d+$/.test(p.key) && p.key !== "0");

export default function FreeRooms({ now }: { now: { dayIndex: number; minutes: number } }) {
  const nowIdx = now.dayIndex <= 4 ? periodIndexAt(now.minutes) : -1;
  const [day, setDay] = useState(now.dayIndex <= 4 ? now.dayIndex : 0);
  const [period, setPeriod] = useState(PERIODS.some((p) => p.i === nowIdx) ? nowIdx : PERIODS[0].i);
  const groups = freeRooms(day, period);

  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-4">
      <h2 className="text-lg font-bold">ห้องว่าง</h2>
      <p className="text-sm text-slate-600">ห้องที่ไม่มีคาบเรียนตามตาราง เหมาะหาที่ทำงานกลุ่มหรือนั่งอ่านหนังสือ</p>

      <div className="mt-3 grid grid-cols-5 gap-1">
        {DAY_NAMES.map((d, i) => (
          <button
            key={d}
            onClick={() => setDay(i)}
            className={`rounded-lg py-2 text-xs font-semibold ${day === i ? "bg-blue-900 text-white" : "bg-slate-100"}`}
          >
            {["จ.", "อ.", "พ.", "พฤ.", "ศ."][i]}
          </button>
        ))}
      </div>
      <div className="mt-2 flex gap-1 overflow-x-auto pb-1">
        {PERIODS.map((p) => (
          <button
            key={p.i}
            onClick={() => setPeriod(p.i)}
            className={`shrink-0 rounded-lg px-3 py-2 text-xs font-semibold ${
              period === p.i ? "bg-blue-900 text-white" : "bg-slate-100"
            }`}
          >
            คาบ {p.key}
            <span className="block font-mono text-[10px] font-normal opacity-70">{p.time.split("-")[0]}</span>
          </button>
        ))}
      </div>

      <div className="mt-4 flex flex-col gap-3">
        {groups.length === 0 && <p className="text-sm text-slate-500">คาบนี้ไม่มีห้องว่าง</p>}
        {groups.map((g) => (
          <div key={g.building}>
            <p className="mb-1 text-xs font-bold text-slate-500">{g.building}</p>
            <div className="flex flex-wrap gap-1.5">
              {g.rooms.map((r) => (
                <span key={r} className="rounded-lg bg-emerald-50 px-2.5 py-1 text-sm font-semibold text-emerald-800">
                  {r}
                </span>
              ))}
            </div>
          </div>
        ))}
      </div>
      <p className="mt-4 text-[11px] text-slate-400">
        ดูจากตารางเรียนอย่างเดียว ห้องอาจถูกใช้สอบ ประชุม หรือล็อกอยู่
      </p>
    </section>
  );
}
