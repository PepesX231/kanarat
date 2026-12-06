"use client";

import { DAY_NAMES, nowInfo, periodLabel, subjectName, type ClassTimetable, type Moment } from "@/lib/timetable";

function fmt(min: number) {
  return `${String(Math.floor(min / 60)).padStart(2, "0")}.${String(min % 60).padStart(2, "0")}`;
}

function Detail({ m, light }: { m: Moment; light?: boolean }) {
  const s = m.slot;
  if (!s || s.type !== "class") return null;
  return (
    <p className={`mt-1 text-sm ${light ? "text-blue-100" : "text-slate-600"}`}>
      {s.code && <span className="font-mono text-xs opacity-80">{s.code} · </span>}
      {s.teacher && s.teacher !== "ที่ปรึกษา" && <>{s.teacher} · </>}
      {s.room && <span className={`font-semibold ${light ? "text-white" : "text-slate-900"}`}>ห้อง {s.room}</span>}
    </p>
  );
}

export default function NowCard({ cls, now }: { cls: ClassTimetable; now: { dayIndex: number; minutes: number } }) {
  const info = nowInfo(cls, now);

  return (
    <section className="rounded-2xl bg-blue-900 p-5 text-white shadow-lg shadow-blue-900/20">
      {info.state === "class" && (
        <>
          <p className="text-xs font-semibold text-blue-200">
            ตอนนี้ · {periodLabel(info.current.periodIndex)} · เหลืออีก {info.minutesLeft} นาที
          </p>
          <p className="mt-1 text-3xl font-bold">{subjectName(info.current.slot)}</p>
          <Detail m={info.current} light />
          {info.next && (
            <div className="mt-4 rounded-xl bg-white p-3 text-slate-900">
              <p className="text-xs font-semibold text-slate-500">
                ถัดไป {fmt(info.next.start)} · {periodLabel(info.next.periodIndex)}
              </p>
              <p className="font-bold">{subjectName(info.next.slot)}</p>
              <Detail m={info.next} />
            </div>
          )}
        </>
      )}

      {info.state === "between" && (
        <>
          <p className="text-xs font-semibold text-blue-200">
            อีก {info.minutesUntil} นาที เริ่ม{periodLabel(info.next.periodIndex)}
          </p>
          <p className="mt-1 text-3xl font-bold">{subjectName(info.next.slot)}</p>
          <Detail m={info.next} light />
        </>
      )}

      {(info.state === "done" || info.state === "weekend") && (
        <>
          <p className="text-xs font-semibold text-blue-200">{info.state === "done" ? "เลิกเรียนแล้ววันนี้" : "วันหยุด"}</p>
          {info.nextDay ? (
            <>
              <p className="mt-1 text-2xl font-bold">
                {info.nextDay.dayIndex === (now.dayIndex + 1) % 7 ? "พรุ่งนี้" : `วัน${DAY_NAMES[info.nextDay.dayIndex]}`} เริ่ม{" "}
                {fmt(info.nextDay.first.start)}
              </p>
              <p className="mt-1 text-sm text-blue-100">คาบแรก: {subjectName(firstClass(cls, info.nextDay.dayIndex))}</p>
            </>
          ) : (
            <p className="mt-1 text-xl font-bold">ไม่มีคาบเรียน</p>
          )}
        </>
      )}

      {!cls.verified && (
        <p className="mt-3 rounded-lg bg-amber-300/20 px-3 py-2 text-xs text-amber-100">
          ตารางห้องนี้อ่านจากไฟล์โรงเรียนได้ไม่ครบ 100% เช็กกับตารางจริงอีกที
        </p>
      )}
    </section>
  );
}

function firstClass(cls: ClassTimetable, dayIndex: number) {
  const slots = cls.days[dayIndex]?.slots ?? [];
  return slots.find((s) => s?.type === "class") ?? null;
}
