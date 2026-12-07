"use client";

import { TIMETABLE, type ClassTimetable } from "@/lib/timetable";
import { heatLevel, thaiSeason, umbrellaAdvice, type Forecast } from "@/lib/weather";
import { Icon } from "./ink";

/** เวลาเลิกเรียนของห้องเรา (ชั่วโมง) */
function homeHour(cls: ClassTimetable | null, day: number) {
  const slots = cls?.days[day]?.slots ?? [];
  let last = -1;
  slots.forEach((s, i) => {
    if (s) last = i;
  });
  const t = last >= 0 ? TIMETABLE.periods[last].time.split("-")[1] : "15.10";
  return Number(t.split(".")[0]) + (Number(t.split(".")[1]) >= 30 ? 1 : 0);
}

export function weatherSummary(fc: Forecast, cls: ClassTimetable | null, now: { dayIndex: number; minutes: number }) {
  // หลัง 17.00 ดูของพรุ่งนี้แทน
  const evening = now.minutes >= 17 * 60;
  const dates = [...new Set(fc.hours.map((h) => h.time.slice(0, 10)))];
  const date = dates[evening ? 1 : 0] ?? dates[0];
  const day = evening ? (now.dayIndex + 1) % 7 : now.dayIndex;
  const hours = fc.hours.filter((h) => h.time.startsWith(date));
  const home = day <= 4 ? homeHour(cls, day) : 16;
  const advice = umbrellaAdvice(hours, home);
  const school = hours.filter((h) => {
    const x = Number(h.time.slice(11, 13));
    return x >= 6 && x <= 18;
  });
  const hottest = school.reduce((m, h) => (h.feels > m.feels ? h : m), school[0]);
  const uvMax = school.reduce((m, h) => Math.max(m, h.uv), 0);
  const topRain = school.reduce((m, h) => Math.max(m, h.rain), 0);
  const [, mo, d] = date.split("-").map(Number);
  return { evening, home, advice, school, hottest, uvMax, topRain, heat: heatLevel(hottest?.feels ?? 0), season: thaiSeason(mo, d) };
}

export default function WeatherDetail({ s }: { s: ReturnType<typeof weatherSummary> }) {
  return (
    <div>
      <p className="font-hand font-bold text-2xl leading-tight">{s.advice.title.replace(/ [☔🌂]$/u, "")}</p>
      <p className="text-sm text-black/60">
        {s.evening ? "พรุ่งนี้ " : ""}
        {s.advice.detail}
      </p>

      {/* แท่งโอกาสฝนรายชั่วโมง ตัวหนา = เวลาเลิกเรียนของห้องเรา */}
      <div className="mt-4 flex h-24 items-end gap-[3px]" aria-label="โอกาสฝนตกรายชั่วโมง">
        {s.school.map((h) => {
          const hr = Number(h.time.slice(11, 13));
          const home = hr === s.home;
          return (
            <div key={h.time} className="flex h-full flex-1 flex-col items-center justify-end gap-1">
              <span className="text-[10px] tabular-nums text-black/50">{h.rain >= 30 ? h.rain : ""}</span>
              <div className="w-full rounded-t-[4px] bg-black" style={{ height: `${Math.max(3, h.rain * 0.72)}%`, opacity: h.rain >= 30 ? 1 : 0.18 }} />
              <span className={`text-[10px] leading-none tabular-nums ${home ? "rounded-full bg-black px-1 py-0.5 font-bold text-white" : "text-black/45"}`}>{hr}</span>
            </div>
          );
        })}
      </div>

      <div className="mt-4 grid grid-cols-3 gap-2 text-center">
        <Stat icon="heat" value={`${Math.round(s.hottest?.feels ?? 0)}°`} label={s.heat.label} />
        <Stat icon="sun" value={`UV ${Math.round(s.uvMax)}`} label={s.uvMax >= 8 ? "แดดแรงมาก" : s.uvMax >= 6 ? "แดดแรง" : "ปกติ"} />
        <Stat icon="rain" value={`${s.topRain}%`} label="ฝนสูงสุด" />
      </div>
      <p className="mt-3 text-xs text-black/50">
        {s.season.name} {s.season.tip}
      </p>
    </div>
  );
}

function Stat({ icon, value, label }: { icon: "heat" | "sun" | "rain"; value: string; label: string }) {
  return (
    <div className="flex flex-col items-center gap-0.5 rounded-2xl bg-mist py-2.5">
      <Icon name={icon} size={20} />
      <b className="text-base tabular-nums">{value}</b>
      <span className="text-[11px] text-black/55">{label}</span>
    </div>
  );
}
