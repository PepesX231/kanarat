"use client";

import { useMemo, useState } from "react";
import { allTeachers, periodIndexAt, subjectName, teacherSchedule, TIMETABLE } from "@/lib/timetable";
import { Icon } from "./ink";
import { DayStrip } from "./WeekView";

export default function TeacherFinder({ now }: { now: { dayIndex: number; minutes: number } }) {
  const teachers = useMemo(() => allTeachers(), []);
  const [q, setQ] = useState("");
  const [picked, setPicked] = useState<string | null>(null);
  const [day, setDay] = useState(now.dayIndex <= 4 ? now.dayIndex : 0);

  const matches = q.trim() ? teachers.filter((t) => t.toLowerCase().includes(q.trim().toLowerCase().replace(/^ครู/, ""))) : [];
  const schedule = picked ? teacherSchedule(picked, day) : [];
  const currentIdx = day === now.dayIndex ? periodIndexAt(now.minutes) : -1;
  const nowEntry = schedule.filter((s) => s.periodIndex === currentIdx);
  const nextEntry = schedule.find((s) => s.periodIndex > currentIdx);
  const isToday = day === now.dayIndex && now.dayIndex <= 4;

  return (
    <div className="flex flex-col gap-4">
      <label className="flex h-14 items-center gap-3 rounded-full bg-mist px-5">
        <Icon name="search" size={22} />
        <input
          value={q}
          onChange={(e) => {
            setQ(e.target.value);
            setPicked(null);
          }}
          placeholder="ชื่อครู"
          aria-label="ค้นหาชื่อครู"
          className="min-w-0 flex-1 bg-transparent text-[17px] outline-none placeholder:text-black/35"
        />
        {q && (
          <button onClick={() => { setQ(""); setPicked(null); }} aria-label="ล้าง">
            <Icon name="close" size={18} />
          </button>
        )}
      </label>

      {!picked && matches.length > 0 && (
        <ul>
          {matches.slice(0, 30).map((t) => (
            <li key={t}>
              <button onClick={() => setPicked(t)} className="flex w-full items-center gap-3 border-b border-black/10 px-2 py-3 text-left">
                <Icon name="person" size={20} />
                {t}
              </button>
            </li>
          ))}
        </ul>
      )}
      {q.trim() && !picked && matches.length === 0 && <p className="px-2 text-sm text-black/50">ไม่พบชื่อนี้ในตาราง</p>}

      {picked && (
        <div className="flex flex-col gap-4">
          <div className="rounded-[28px] bg-black p-5 text-white">
            <p className="font-hand text-[1.9rem] leading-tight">{picked}</p>
            {isToday && (
              <p className="mt-2 flex items-center gap-2 text-[15px]">
                <Icon name="pin" size={18} />
                {nowEntry.length > 0 ? (
                  <span>
                    ตอนนี้อยู่ห้อง <b className="text-xl">{nowEntry[0].slot.room}</b> · ม.{nowEntry.map((e) => e.classId).join(", ")}
                  </span>
                ) : nextEntry ? (
                  <span>
                    ว่าง · {TIMETABLE.periods[nextEntry.periodIndex].time.split("-")[0]} ไปห้อง <b>{nextEntry.slot.room}</b>
                  </span>
                ) : (
                  <span>วันนี้หมดคาบสอนแล้ว</span>
                )}
              </p>
            )}
          </div>

          <DayStrip day={day} today={now.dayIndex <= 4 ? now.dayIndex : undefined} onPick={setDay} />
          <ol>
            {schedule.length === 0 && <p className="px-1 text-sm text-black/50">ไม่มีคาบสอน</p>}
            {schedule.map((s, k) => {
              const on = s.periodIndex === currentIdx;
              return (
                <li key={k} className={`flex items-center gap-3 border-b border-black/10 px-1 py-2.5 ${on ? "-mx-1 rounded-2xl border-transparent bg-black px-3 text-white" : ""}`}>
                  <span className={`w-11 shrink-0 text-xs tabular-nums ${on ? "text-white/70" : "text-black/45"}`}>
                    {TIMETABLE.periods[s.periodIndex].time.split("-")[0]}
                  </span>
                  <span className="min-w-0 flex-1 truncate text-[15px]">
                    <b>ม.{s.classId}</b> {subjectName(s.slot)}
                  </span>
                  <b className="tabular-nums">{s.slot.room}</b>
                </li>
              );
            })}
          </ol>
          <p className="px-1 text-xs text-black/45">ตามตารางเรียน ไม่รวมสอนแทนหรือย้ายห้อง</p>
        </div>
      )}
    </div>
  );
}
