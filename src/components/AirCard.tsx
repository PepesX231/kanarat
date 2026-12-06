"use client";

import { useEffect, useState } from "react";
import { pm25Level, type AirReading } from "@/lib/air";
import { isPE, TIMETABLE, type ClassTimetable } from "@/lib/timetable";

const TONE = {
  blue: "bg-sky-50 border-sky-200 text-sky-900",
  green: "bg-emerald-50 border-emerald-200 text-emerald-900",
  yellow: "bg-yellow-50 border-yellow-200 text-yellow-900",
  orange: "bg-orange-50 border-orange-300 text-orange-900",
  red: "bg-rose-50 border-rose-300 text-rose-900",
};
const DOT = { blue: "bg-sky-500", green: "bg-emerald-500", yellow: "bg-yellow-400", orange: "bg-orange-500", red: "bg-rose-600" };

export default function AirCard({ cls, now }: { cls: ClassTimetable; now: { dayIndex: number; minutes: number } }) {
  const [air, setAir] = useState<AirReading | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let alive = true;
    const load = () =>
      fetch("/api/air")
        .then((r) => (r.ok ? r.json() : Promise.reject()))
        .then((j: AirReading) => alive && (setAir(j), setFailed(false)))
        .catch(() => alive && setFailed(true));
    load();
    const t = setInterval(load, 15 * 60_000);
    return () => {
      alive = false;
      clearInterval(t);
    };
  }, []);

  if (failed && !air) return null;
  if (!air) return <section className="h-20 animate-pulse rounded-2xl bg-slate-100" />;

  const level = pm25Level(air.pm25);
  // วันนี้มีพละกลางแจ้งไหม (ยังไม่ถึงเวลาเลิก)
  const peToday =
    now.dayIndex <= 4
      ? (cls.days[now.dayIndex]?.slots ?? [])
          .map((s, i) => ({ s, i }))
          .filter(({ s, i }) => isPE(s) && endMinutes(i) > now.minutes)
      : [];
  const warnPE = peToday.length > 0 && (level.key === "orange" || level.key === "red");

  return (
    <section className={`rounded-2xl border p-4 ${TONE[level.key]}`}>
      <div className="flex items-center justify-between gap-3">
        <div>
          <p className="text-xs font-semibold opacity-70">😷 ฝุ่น PM2.5 แถวโรงเรียน</p>
          <p className="mt-1 flex items-center gap-2 text-xl font-bold">
            <span className={`inline-block h-3 w-3 rounded-full ${DOT[level.key]}`} />
            {air.pm25} <span className="text-sm font-semibold">มคก./ลบ.ม. · {level.label}</span>
          </p>
          <p className="mt-0.5 text-sm">{level.advice}</p>
        </div>
      </div>
      {warnPE && (
        <p className="mt-3 rounded-xl bg-white/70 p-3 text-sm font-semibold">
          ⚠️ วันนี้มีพละที่สนาม ({peToday.map(({ i }) => `คาบ ${TIMETABLE.periods[i].key}`).join(", ")}) พกหน้ากากไปด้วย
        </p>
      )}
      <p className="mt-2 text-[11px] opacity-60">
        เฉลี่ยจาก {air.stations.map((s) => `${s.name} (${s.km} กม.)`).join(", ")} · วัดเมื่อ {air.measuredAt.slice(11)} น. ·
        ข้อมูล Air4Thai
      </p>
    </section>
  );
}

function endMinutes(i: number) {
  const t = TIMETABLE.periods[i]?.time.split("-")[1] ?? "00.00";
  const [h, m] = t.split(".").map(Number);
  return h * 60 + m;
}
