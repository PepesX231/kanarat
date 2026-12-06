"use client";

import { useMemo, useState } from "react";
import { allTeachers, DAY_NAMES, periodIndexAt, subjectName, teacherSchedule, TIMETABLE } from "@/lib/timetable";

export default function TeacherFinder({ now }: { now: { dayIndex: number; minutes: number } }) {
  const teachers = useMemo(() => allTeachers(), []);
  const [q, setQ] = useState("");
  const [picked, setPicked] = useState<string | null>(null);
  const [day, setDay] = useState(now.dayIndex <= 4 ? now.dayIndex : 0);

  const matches = q.trim()
    ? teachers.filter((t) => t.toLowerCase().includes(q.trim().toLowerCase().replace(/^ครู/, "")))
    : [];
  const schedule = picked ? teacherSchedule(picked, day) : [];
  const currentIdx = day === now.dayIndex ? periodIndexAt(now.minutes) : -1;
  const nowEntry = schedule.filter((s) => s.periodIndex === currentIdx);
  const nextEntry = schedule.find((s) => s.periodIndex > currentIdx);

  return (
    <section className="flex flex-col gap-3">
      <div className="rounded-2xl border border-slate-200 bg-white p-4">
        <h2 className="text-lg font-bold">ครูอยู่ไหน?</h2>
        <p className="text-sm text-slate-600">พิมพ์ชื่อครู ดูว่าตอนนี้สอนห้องไหน (จากตารางเรียนทุกห้อง)</p>
        <input
          value={q}
          onChange={(e) => {
            setQ(e.target.value);
            setPicked(null);
          }}
          placeholder="เช่น สมศรี หรือ David"
          className="mt-3 w-full rounded-xl border border-slate-200 px-3 py-3"
        />
        {!picked && matches.length > 0 && (
          <ul className="mt-2 max-h-64 overflow-auto rounded-xl border border-slate-100">
            {matches.slice(0, 30).map((t) => (
              <li key={t}>
                <button onClick={() => setPicked(t)} className="w-full px-3 py-2 text-left hover:bg-slate-50">
                  {t}
                </button>
              </li>
            ))}
          </ul>
        )}
        {q.trim() && !picked && matches.length === 0 && (
          <p className="mt-2 text-sm text-slate-500">ไม่พบชื่อนี้ในตารางเรียน</p>
        )}
      </div>

      {picked && (
        <div className="rounded-2xl border border-slate-200 bg-white p-4">
          <p className="text-xl font-bold">{picked}</p>
          {day === now.dayIndex && now.dayIndex <= 4 && (
            <p className="mt-1 text-sm">
              {nowEntry.length > 0 ? (
                <>
                  ตอนนี้สอน <b>ม.{nowEntry.map((e) => e.classId).join(", ม.")}</b> ที่ห้อง <b>{nowEntry[0].slot.room}</b>
                </>
              ) : nextEntry ? (
                <>
                  ตอนนี้ไม่มีคาบสอน · คาบถัดไป {TIMETABLE.periods[nextEntry.periodIndex].time.split("-")[0]} ห้อง{" "}
                  <b>{nextEntry.slot.room}</b>
                </>
              ) : (
                "วันนี้ไม่มีคาบสอนแล้ว"
              )}
            </p>
          )}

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

          <ol className="mt-3 flex flex-col gap-1.5">
            {schedule.length === 0 && <p className="text-sm text-slate-500">ไม่มีคาบสอนวัน{DAY_NAMES[day]}</p>}
            {schedule.map((s, k) => (
              <li
                key={k}
                className={`flex gap-3 rounded-xl px-3 py-2 ${s.periodIndex === currentIdx ? "bg-blue-50 ring-2 ring-blue-900" : "bg-slate-50"}`}
              >
                <span className="w-[4.6rem] shrink-0 font-mono text-[11px] text-slate-500">
                  {TIMETABLE.periods[s.periodIndex].time.replace("-", "–")}
                </span>
                <span className="flex-1 text-sm">
                  <b>ม.{s.classId}</b> · {subjectName(s.slot)}
                </span>
                <span className="text-sm font-bold">{s.slot.room}</span>
              </li>
            ))}
          </ol>
          <p className="mt-3 text-[11px] text-slate-400">
            ตามตารางเรียน ครูอาจอยู่ที่อื่นช่วงไม่มีคาบ หรือมีสอนแทน/เปลี่ยนห้องที่ไม่ได้อยู่ในไฟล์
          </p>
        </div>
      )}
    </section>
  );
}
