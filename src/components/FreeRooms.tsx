"use client";

import { useState } from "react";
import { periodIndexAt, TIMETABLE } from "@/lib/timetable";
import { BuildingCard, useRooms } from "./RoomGrid";
import { DayStrip } from "./WeekView";

// คาบเรียนปกติ 1-10
export const PERIODS = TIMETABLE.periods.map((p, i) => ({ ...p, i })).filter((p) => /^\d+$/.test(p.key) && p.key !== "0");

export function PeriodStrip({ period, onPick, nowIdx }: { period: number; onPick: (i: number) => void; nowIdx?: number }) {
  return (
    <div className="no-scrollbar -mx-4 flex gap-1.5 overflow-x-auto px-4 py-1">
      {PERIODS.map((p) => (
        <button
          key={p.i}
          onClick={() => onPick(p.i)}
          className={`flex h-12 shrink-0 flex-col items-center justify-center rounded-2xl border-2 border-black px-3 leading-tight ${
            period === p.i ? "bg-black text-white" : "bg-white"
          }`}
        >
          <span className={`text-[10px] ${period === p.i ? "text-white/60" : "text-black/50"}`}>{p.i === nowIdx ? "ตอนนี้" : `คาบ ${p.key}`}</span>
          <b className="text-sm tabular-nums">{p.time.split("-")[0]}</b>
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
        <p className="font-hand text-[1.7rem] leading-none">ว่าง {free} ห้อง</p>
        <p className="flex items-center gap-3 text-xs font-semibold">
          <span className="flex items-center gap-1">
            <i className="h-3.5 w-3.5 rounded border-2 border-black bg-[#7DDC8B]" /> ว่าง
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
