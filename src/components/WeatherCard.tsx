"use client";

import { useEffect, useState } from "react";
import { TIMETABLE, type ClassTimetable } from "@/lib/timetable";
import { heatLevel, thaiSeason, umbrellaAdvice, WEATHER_ICON, type Forecast } from "@/lib/weather";

const TONE = ["bg-emerald-50 border-emerald-200", "bg-amber-50 border-amber-200", "bg-sky-100 border-sky-300"];

/** เวลาเลิกเรียนของห้องเรา (ชั่วโมง) */
function homeHour(cls: ClassTimetable | null, day: number) {
  const slots = cls?.days[day]?.slots ?? [];
  let last = -1;
  slots.forEach((s, i) => { if (s) last = i; });
  const t = last >= 0 ? TIMETABLE.periods[last].time.split("-")[1] : "15.10";
  return Number(t.split(".")[0]) + (Number(t.split(".")[1]) >= 30 ? 1 : 0);
}

export default function WeatherCard({ cls, now }: { cls: ClassTimetable | null; now: { dayIndex: number; minutes: number } }) {
  const [fc, setFc] = useState<Forecast | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let alive = true;
    const load = () =>
      fetch("/api/weather")
        .then((r) => (r.ok ? r.json() : Promise.reject()))
        .then((j: Forecast) => alive && (setFc(j), setFailed(false)))
        .catch(() => alive && setFailed(true));
    load();
    const t = setInterval(load, 30 * 60_000);
    return () => { alive = false; clearInterval(t); };
  }, []);

  if (failed && !fc) return null;
  if (!fc) return <section className="h-28 animate-pulse rounded-2xl bg-slate-100" />;

  // หลัง 17.00 ดูของพรุ่งนี้แทน
  const evening = now.minutes >= 17 * 60;
  const dates = [...new Set(fc.hours.map((h) => h.time.slice(0, 10)))];
  const date = dates[evening ? 1 : 0] ?? dates[0];
  const day = evening ? (now.dayIndex + 1) % 7 : now.dayIndex;
  const hours = fc.hours.filter((h) => h.time.startsWith(date));
  const home = day <= 4 ? homeHour(cls, day) : 16;
  const advice = umbrellaAdvice(hours, home);
  const school = hours.filter((h) => { const x = Number(h.time.slice(11, 13)); return x >= 6 && x <= 18; });
  const hottest = school.reduce((m, h) => (h.feels > m.feels ? h : m), school[0]);
  const uvMax = school.reduce((m, h) => Math.max(m, h.uv), 0);
  const heat = heatLevel(hottest?.feels ?? 0);
  const [, mo, d] = date.split("-").map(Number);
  const season = thaiSeason(mo, d);

  return (
    <section className={`rounded-2xl border p-4 ${TONE[advice.level]}`}>
      <p className="text-xs font-semibold text-slate-600">
        {season.icon} {season.name} · อากาศ{evening ? "พรุ่งนี้" : "วันนี้"}ที่โรงเรียน
      </p>
      <p className="mt-1 text-xl font-bold">{advice.title}</p>
      <p className="text-sm text-slate-700">{advice.detail}</p>

      {/* แท่งโอกาสฝนตกรายชั่วโมง */}
      <div className="mt-3 flex items-end gap-[3px]" aria-label="โอกาสฝนตกรายชั่วโมง">
        {school.map((h) => {
          const hr = Number(h.time.slice(11, 13));
          const isHome = hr === home;
          return (
            <div key={h.time} className="flex flex-1 flex-col items-center gap-0.5">
              <span className="text-[10px] leading-none">{WEATHER_ICON[h.code] ?? ""}</span>
              <div className="flex h-12 w-full items-end rounded-sm bg-white/70">
                <div className="w-full rounded-sm bg-sky-500" style={{ height: `${Math.max(4, h.rain)}%`, opacity: h.rain >= 30 ? 1 : 0.45 }} />
              </div>
              <span className={`text-[9px] leading-none ${isHome ? "font-bold text-blue-900" : "text-slate-500"}`}>{hr}</span>
            </div>
          );
        })}
      </div>
      <p className="mt-1 text-[10px] text-slate-500">แท่งฟ้า = โอกาสฝนตก (%) · ตัวหนา = เวลาเลิกเรียนของห้องเรา</p>

      <div className="mt-3 grid grid-cols-3 gap-2 text-center text-xs">
        <div className="rounded-lg bg-white/70 p-2">
          <p className="text-slate-500">ร้อนสุด</p>
          <p className="text-base font-bold">{Math.round(hottest?.temp ?? 0)}°</p>
        </div>
        <div className="rounded-lg bg-white/70 p-2">
          <p className="text-slate-500">รู้สึกเหมือน</p>
          <p className={`text-base font-bold ${heat.tone}`}>{Math.round(hottest?.feels ?? 0)}°</p>
          <p className={`text-[10px] ${heat.tone}`}>{heat.label}</p>
        </div>
        <div className="rounded-lg bg-white/70 p-2">
          <p className="text-slate-500">UV สูงสุด</p>
          <p className={`text-base font-bold ${uvMax >= 8 ? "text-rose-600" : uvMax >= 6 ? "text-orange-600" : ""}`}>{Math.round(uvMax)}</p>
          <p className="text-[10px] text-slate-500">{uvMax >= 8 ? "กางร่มกันแดด" : uvMax >= 6 ? "แดดแรง" : "ปกติ"}</p>
        </div>
      </div>
      <p className="mt-2 text-xs text-slate-600">{season.tip}</p>
      <p className="mt-1 text-[10px] text-slate-400">พยากรณ์จาก Open-Meteo ณ ตำแหน่งโรงเรียน · อัปเดตทุก 30 นาที</p>
    </section>
  );
}
