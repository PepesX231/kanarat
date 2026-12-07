"use client";

import { useState } from "react";
import { periodIndexAt, TIMETABLE } from "@/lib/timetable";
import { BuildingCard, useRooms } from "./RoomGrid";
import { DayStrip } from "./WeekView";

// คาบเรียนปกติ 1-10
export const PERIODS = TIMETABLE.periods.map((p, i) => ({ ...p, i })).filter((p) => /^\d+$/.test(p.key) && p.key !== "0");

export function PeriodStrip({ period, onPick, nowIdx }: { period: number; onPick: (i: number) => void; nowIdx?: number }) {
  return (
    <div className="grid grid-cols-5 gap-1.5">
      {PERIODS.map((p) => (
        <button
          key={p.i}
          onClick={() => onPick(p.i)}
          aria-pressed={period === p.i}
          className={`press relative flex h-14 flex-col items-center justify-center rounded-2xl leading-tight ${period === p.i ? "bg-[#141414] text-white" : "bg-white"}`}
        >
          <span className={`text-[11px] font-semibold ${period === p.i ? "text-white/60" : "text-black/50"}`}>คาบ {p.key}</span>
          <b className="text-sm tabular-nums">{p.time.split("-")[0]}</b>
          {p.i === nowIdx && <i className="absolute right-1.5 top-1.5 h-2 w-2 rounded-full bg-[#B5D45B]" aria-label="ตอนนี้" />}
        </button>
      ))}
    </div>
  );
}

/** ห้องว่าง: ผังตึกแต่ละหลัง ช่องเขียว = ว่าง แตะช่องดูว่าใครใช้ */
export default function FreeRooms({ now }: { now: { dayIndex: number; minutes: number } }) {
  const nowIdx = now.dayIndex <= 4 ? periodIndexAt(now.minutes) : -1;
  const [day, setDay] = useState(now.dayIndex <= 4 ? now.dayIndex : 0);
  const [period, setPeriod] = useState(PERIODS.some((p) => p.i === nowIdx) ? nowIdx : PERIODS[0].i);
  const { buildings, uses } = useRooms(day, period);
  const free = buildings.reduce((n, b) => n + b.floors.reduce((m, f) => m + f.rooms.filter((r) => !uses.has(r)).length, 0), 0);

  return (
    <div className="flex flex-col gap-3">
      <DayStrip day={day} today={now.dayIndex <= 4 ? now.dayIndex : undefined} onPick={setDay} />
      <PeriodStrip period={period} onPick={setPeriod} nowIdx={day === now.dayIndex ? nowIdx : undefined} />

      <div className="flex items-center justify-between px-1 pt-1">
        <p className="font-hand text-[1.7rem] font-bold leading-none">ว่าง {free} ห้อง</p>
        <p className="flex items-center gap-3 text-xs font-semibold">
          <span className="flex items-center gap-1">
            <i className="h-3.5 w-3.5 rounded bg-[#7DDC8B]" /> ว่าง
          </span>
          <span className="flex items-center gap-1">
            <i className="h-3.5 w-3.5 rounded bg-[#ddd]" /> มีเรียน
          </span>
        </p>
      </div>
      <div className="flex flex-col gap-4">
        {buildings.map((b) => (
          <BuildingCard key={b.id} b={b} uses={uses} />
        ))}
      </div>
      <p className="mt-2 px-1 text-xs text-black/45">ดูจากตารางเรียน ห้องอาจถูกใช้สอบ ประชุม หรือล็อกอยู่ แตะช่องเพื่อดูว่าห้องนั้นเรียนอะไร</p>
    </div>
  );
}
