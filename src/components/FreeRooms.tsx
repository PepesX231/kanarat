"use client";

import { useState } from "react";
import { freeRooms, periodIndexAt, TIMETABLE } from "@/lib/timetable";
import { DayStrip } from "./WeekView";

// คาบเรียนปกติ 1-10
const PERIODS = TIMETABLE.periods.map((p, i) => ({ ...p, i })).filter((p) => /^\d+$/.test(p.key) && p.key !== "0");

export default function FreeRooms({ now }: { now: { dayIndex: number; minutes: number } }) {
  const nowIdx = now.dayIndex <= 4 ? periodIndexAt(now.minutes) : -1;
  const [day, setDay] = useState(now.dayIndex <= 4 ? now.dayIndex : 0);
  const [period, setPeriod] = useState(PERIODS.some((p) => p.i === nowIdx) ? nowIdx : PERIODS[0].i);
  const groups = freeRooms(day, period);
  const total = groups.reduce((n, g) => n + g.rooms.length, 0);

  return (
    <div className="flex flex-col gap-3">
      <DayStrip day={day} today={now.dayIndex <= 4 ? now.dayIndex : undefined} onPick={setDay} />
      <div className="no-scrollbar -mx-4 flex gap-1.5 overflow-x-auto px-4">
        {PERIODS.map((p) => (
          <button
            key={p.i}
            onClick={() => setPeriod(p.i)}
            className={`h-11 shrink-0 rounded-full px-3.5 text-sm font-semibold tabular-nums ${period === p.i ? "bg-black text-white" : "bg-mist"}`}
          >
            {p.time.split("-")[0]}
          </button>
        ))}
      </div>

      <p className="mt-2 px-1 font-hand text-2xl">ว่าง {total} ห้อง</p>
      <div className="flex flex-col gap-4">
        {groups.map((g) => (
          <div key={g.building}>
            <p className="mb-1.5 px-1 text-xs font-semibold text-black/50">{g.building}</p>
            <div className="flex flex-wrap gap-1.5">
              {g.rooms.map((r) => (
                <span key={r} className="rounded-full border-2 border-black px-3 py-1 text-sm font-semibold tabular-nums">
                  {r}
                </span>
              ))}
            </div>
          </div>
        ))}
      </div>
      <p className="mt-2 px-1 text-xs text-black/45">ดูจากตารางเรียน ห้องอาจถูกใช้สอบ ประชุม หรือล็อก</p>
    </div>
  );
}
