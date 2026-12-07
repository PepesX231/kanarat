"use client";

import { useMemo, useState } from "react";
import { allTeachers, periodIndexAt, subjectName, teacherSchedule, TIMETABLE } from "@/lib/timetable";
import { Card, SubjectArt, subjectKey, SUBJECT } from "./art";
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
      <label className="flex h-14 items-center gap-3 rounded-full border-[3px] border-black bg-white px-5 shadow-[4px_4px_0_#000]">
        <Icon name="search" size={22} />
        <input
          value={q}
          onChange={(e) => {
            setQ(e.target.value);
            setPicked(null);
          }}
          placeholder="พิมพ์ชื่อครู เช่น ทัศนีย์"
          aria-label="ค้นหาชื่อครู"
          className="min-w-0 flex-1 bg-transparent text-[17px] outline-none placeholder:text-black/35"
        />
        {q && (
          <button
            onClick={() => {
              setQ("");
              setPicked(null);
            }}
            aria-label="ล้าง"
          >
            <Icon name="close" size={18} />
          </button>
        )}
      </label>

      {!picked && matches.length > 0 && (
        <ul className="flex flex-wrap gap-2">
          {matches.slice(0, 30).map((t) => (
            <li key={t}>
              <button onClick={() => setPicked(t)} className="flex h-11 items-center gap-2 rounded-full border-2 border-black bg-white px-4 text-left font-semibold">
                <Icon name="person" size={18} />
                {t}
              </button>
            </li>
          ))}
        </ul>
      )}
      {q.trim() && !picked && matches.length === 0 && <p className="px-2 text-sm text-black/50">ไม่พบชื่อนี้ในตาราง</p>}

      {picked && (
        <div className="flex flex-col gap-4">
          <Card color="#111" className="p-5 text-white">
            <p className="text-xs font-semibold text-white/60">ครู</p>
            <p className="font-hand text-[2rem] leading-tight">{picked}</p>
            {isToday && (
              <div className="mt-3 flex items-center gap-3 rounded-2xl bg-white p-3 text-black">
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[#FFC93C]">
                  <Icon name="pin" size={22} />
                </span>
                {nowEntry.length > 0 ? (
                  <p className="text-[15px] leading-snug">
                    ตอนนี้สอนอยู่ห้อง <b className="text-2xl">{nowEntry[0].slot.room}</b>
                    <br />
                    <span className="text-sm text-black/60">ม.{nowEntry.map((e) => e.classId).join(", ")} · {subjectName(nowEntry[0].slot)}</span>
                  </p>
                ) : nextEntry ? (
                  <p className="text-[15px] leading-snug">
                    ตอนนี้ว่าง ไม่มีคาบสอน
                    <br />
                    <span className="text-sm text-black/60">
                      คาบต่อไป {TIMETABLE.periods[nextEntry.periodIndex].time.split("-")[0]} ห้อง <b className="text-black">{nextEntry.slot.room}</b>
                    </span>
                  </p>
                ) : (
                  <p className="text-[15px]">วันนี้สอนครบทุกคาบแล้ว</p>
                )}
              </div>
            )}
          </Card>

          <DayStrip day={day} today={now.dayIndex <= 4 ? now.dayIndex : undefined} onPick={setDay} />
          <ol className="flex flex-col gap-2.5">
            {schedule.length === 0 && <p className="px-1 text-sm text-black/50">วันนี้ไม่มีคาบสอน</p>}
            {schedule.map((s, i) => {
              const on = s.periodIndex === currentIdx;
              const name = subjectName(s.slot);
              const k = subjectKey(s.slot, name);
              return (
                <li
                  key={i}
                  className={`flex items-center gap-3 rounded-[20px] border-[3px] border-black p-2.5 pr-3 ${on ? "shadow-[4px_4px_0_#000]" : ""}`}
                  style={{ background: SUBJECT[k].color }}
                >
                  <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border-2 border-black bg-white">
                    <svg viewBox="0 0 100 100" className="h-8 w-8" aria-hidden>
                      <SubjectArt k={k} />
                    </svg>
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-xs font-semibold tabular-nums text-black/60">
                      {on ? "ตอนนี้ · " : ""}
                      {TIMETABLE.periods[s.periodIndex].time}
                    </span>
                    <span className="block truncate font-bold">
                      ม.{s.classId} · {name}
                    </span>
                  </span>
                  <b className="rounded-xl bg-black px-2.5 py-1 tabular-nums text-white">{s.slot.room}</b>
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
