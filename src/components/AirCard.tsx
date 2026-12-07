"use client";

import { pm25Level, type AirReading } from "@/lib/air";
import { isPE, TIMETABLE, type ClassTimetable } from "@/lib/timetable";

export const AIR_COLOR = { blue: "#3B82F6", green: "#2FB36D", yellow: "#F4B400", orange: "#F07A1A", red: "#E5432F" };

/** วันนี้มีพละกลางแจ้งตอนฝุ่นสูงไหม */
export function peWarning(air: AirReading, cls: ClassTimetable, now: { dayIndex: number; minutes: number }) {
  const level = pm25Level(air.pm25);
  if (now.dayIndex > 4 || (level.key !== "orange" && level.key !== "red")) return [];
  return (cls.days[now.dayIndex]?.slots ?? [])
    .map((s, i) => ({ s, i }))
    .filter(({ s, i }) => isPE(s) && endMinutes(i) > now.minutes)
    .map(({ i }) => TIMETABLE.periods[i].key);
}

export default function AirDetail({ air, cls, now }: { air: AirReading; cls: ClassTimetable; now: { dayIndex: number; minutes: number } }) {
  const level = pm25Level(air.pm25);
  const pe = peWarning(air, cls, now);
  // แถบเทียบเกณฑ์ 0–100
  const scale = [15, 25, 37.5, 75, 100];
  const keys = ["blue", "green", "yellow", "orange", "red"] as const;
  return (
    <div>
      <p className="font-hand font-bold text-2xl leading-tight">{level.label}</p>
      <p className="text-sm text-black/60">{level.advice}</p>

      <div className="relative mt-5">
        <div className="flex h-3 overflow-hidden rounded-full">
          {keys.map((k, i) => (
            <i key={k} style={{ background: AIR_COLOR[k], flex: scale[i] - (scale[i - 1] ?? 0) }} />
          ))}
        </div>
        <span
          className="absolute -top-2 h-7 w-1.5 -translate-x-1/2 rounded-full border-2 border-white bg-black"
          style={{ left: `${Math.min(100, air.pm25)}%` }}
        />
        <div className="mt-1 flex justify-between text-[10px] tabular-nums text-black/45">
          <span>0</span>
          <span>25</span>
          <span>75</span>
          <span>100+</span>
        </div>
      </div>

      {pe.length > 0 && (
        <p className="mt-3 rounded-2xl bg-black px-3 py-2.5 text-sm font-semibold text-white">มีพละคาบ {pe.join(", ")} พกหน้ากากไปด้วย</p>
      )}
      <p className="mt-3 text-xs text-black/45">
        Air4Thai สถานี {air.stations.map((s) => `${s.name} ${s.km} กม.`).join(", ")} วัดเมื่อ {air.measuredAt.slice(11)} น.
      </p>
    </div>
  );
}

function endMinutes(i: number) {
  const t = TIMETABLE.periods[i]?.time.split("-")[1] ?? "00.00";
  const [h, m] = t.split(".").map(Number);
  return h * 60 + m;
}
