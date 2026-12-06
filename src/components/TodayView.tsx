"use client";

import { useState, type ReactNode } from "react";
import { pm25Level } from "@/lib/air";
import { useAir, useForecast } from "@/lib/live";
import type { ClassTimetable } from "@/lib/timetable";
import AirDetail, { AIR_COLOR, peWarning } from "./AirCard";
import FerryDetail, { FERRY_COLOR, FERRY_SHORT, useFerry } from "./FerryCard";
import { Icon, type IconName } from "./ink";
import NowCard from "./NowCard";
import WeatherDetail, { weatherSummary } from "./WeatherCard";
import WeekView from "./WeekView";

type Panel = "rain" | "air" | "ferry";

/** หน้า "วันนี้": โปสเตอร์คาบตอนนี้ + ไอคอน 3 ช่อง (ฝน ฝุ่น เรือ) แตะดูรายละเอียด + ตารางทั้งวัน */
export default function TodayView({ cls, now }: { cls: ClassTimetable; now: { dayIndex: number; minutes: number } }) {
  const fc = useForecast();
  const air = useAir();
  const ferry = useFerry();
  const [open, setOpen] = useState<Panel | null>(null);

  const w = fc.data ? weatherSummary(fc.data, cls, now) : null;
  const a = air.data ? pm25Level(air.data.pm25) : null;
  const pe = air.data ? peWarning(air.data, cls, now) : [];
  const f = ferry.summary;
  const toggle = (p: Panel) => setOpen((o) => (o === p ? null : p));

  return (
    <div className="flex flex-col gap-5">
      <NowCard cls={cls} now={now} />

      <div className="grid grid-cols-3 gap-2.5">
        <Tile
          icon="umbrella"
          on={open === "rain"}
          onClick={() => toggle("rain")}
          value={w ? `${w.topRain}%` : fc.failed ? "–" : null}
          label={w ? (w.advice.level === 2 ? "พกร่ม" : w.advice.level === 1 ? "ร่มพับ" : "ไม่ต้องพก") : "ฝน"}
          dot={w && w.advice.level === 2 ? "#000" : undefined}
        />
        <Tile
          icon="mask"
          on={open === "air"}
          onClick={() => toggle("air")}
          value={air.data ? `${Math.round(air.data.pm25)}` : air.failed ? "–" : null}
          label={a ? (a.label.length > 8 ? "มีผลสุขภาพ" : a.label) : "ฝุ่น"}
          dot={a ? AIR_COLOR[a.key] : undefined}
          alert={pe.length > 0}
        />
        <Tile
          icon="boat"
          on={open === "ferry"}
          onClick={() => toggle("ferry")}
          value={f ? FERRY_SHORT[f.status] : "?"}
          label="เรือข้ามฟาก"
          dot={f ? FERRY_COLOR[f.status] : undefined}
          small
        />
      </div>

      {open && (
        <div className="-mt-2 rounded-[28px] border-2 border-black p-5">
          {open === "rain" && (w ? <WeatherDetail s={w} /> : <Empty>โหลดพยากรณ์ไม่ได้</Empty>)}
          {open === "air" && (air.data ? <AirDetail air={air.data} cls={cls} now={now} /> : <Empty>โหลดค่าฝุ่นไม่ได้</Empty>)}
          {open === "ferry" && <FerryDetail ferry={ferry} />}
        </div>
      )}

      <WeekView cls={cls} now={now} />
    </div>
  );
}

function Tile({
  icon,
  value,
  label,
  on,
  onClick,
  dot,
  alert,
  small,
}: {
  icon: IconName;
  value: string | null;
  label: string;
  on: boolean;
  onClick: () => void;
  dot?: string;
  alert?: boolean;
  small?: boolean;
}) {
  return (
    <button
      onClick={onClick}
      aria-expanded={on}
      className={`relative flex aspect-square flex-col justify-between rounded-[26px] p-3.5 text-left transition-colors ${
        on ? "bg-black text-white" : "bg-mist text-black"
      }`}
    >
      <span className="flex items-center justify-between">
        <Icon name={icon} size={26} />
        {dot && <i className="h-2.5 w-2.5 rounded-full ring-2 ring-white" style={{ background: dot }} />}
      </span>
      <span>
        {value === null ? (
          <span className="block h-7 w-12 animate-pulse rounded-lg bg-black/10" />
        ) : (
          <b className={`block leading-none tabular-nums ${small ? "text-xl" : "text-[1.7rem]"}`}>{value}</b>
        )}
        <span className={`mt-1 block truncate text-[11px] ${on ? "text-white/70" : "text-black/55"}`}>{label}</span>
      </span>
      {alert && <span className="absolute -right-1 -top-1 rounded-full bg-black px-1.5 text-[10px] font-bold text-white ring-2 ring-white">พละ</span>}
    </button>
  );
}

function Empty({ children }: { children: ReactNode }) {
  return <p className="text-sm text-black/55">{children}</p>;
}
