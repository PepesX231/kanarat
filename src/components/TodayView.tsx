"use client";

import { useState, type ReactNode } from "react";
import { pm25Level } from "@/lib/air";
import { useAir, useForecast } from "@/lib/live";
import type { ClassTimetable } from "@/lib/timetable";
import AirDetail, { AIR_COLOR, peWarning } from "./AirCard";
import { C, Card, FerryArt } from "./art";
import FerryDetail, { FERRY_COLOR, useFerry } from "./FerryCard";
import { Icon } from "./ink";
import NowCard from "./NowCard";
import WeatherDetail, { weatherSummary } from "./WeatherCard";
import WeekView from "./WeekView";

type Panel = "rain" | "air" | "ferry";

const RAIN_TEXT = ["ไม่ต้องพกร่ม", "พกร่มพับไว้ในกระเป๋า", "ฝนมาแน่ พกร่มไปด้วย"];
const FERRY_TEXT = {
  normal: "เรือมาปกติ",
  queue: "คิวยาว เผื่อเวลา",
  stopped: "เรือไม่มา หาทางอื่น",
  flood: "น้ำขึ้น ระวังท่าเรือ",
};

/** หน้า "วันนี้": การ์ดคาบตอนนี้ + การ์ดฝน ฝุ่น เรือ (เขียนเป็นประโยคชัด ๆ แตะดูรายละเอียด) + ตารางทั้งวัน */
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
  const dirty = a && a.key !== "blue" && a.key !== "green";

  return (
    <div className="flex flex-col gap-5">
      <NowCard cls={cls} now={now} />

      <div className="flex flex-col gap-3">
        <Info
          color="#BFE0FF"
          on={open === "rain"}
          onClick={() => toggle("rain")}
          art={<Ring pct={w ? w.topRain : 0} color={C.sky} />}
          label={w?.evening ? "ฝนพรุ่งนี้" : "ฝนวันนี้"}
          value={w ? `${w.topRain}%` : null}
          unit="โอกาสฝนตก"
          text={w ? RAIN_TEXT[w.advice.level] : fc.failed ? "โหลดพยากรณ์ไม่ได้" : null}
        >
          {w ? <WeatherDetail s={w} /> : <Empty>โหลดพยากรณ์ไม่ได้</Empty>}
        </Info>

        <Info
          color={a ? `${AIR_COLOR[a.key]}55` : "#eee"}
          on={open === "air"}
          onClick={() => toggle("air")}
          art={<Gauge value={air.data?.pm25 ?? 0} color={a ? AIR_COLOR[a.key] : "#ddd"} />}
          label="ฝุ่น PM2.5"
          value={air.data ? `${Math.round(air.data.pm25)}` : null}
          unit="ไมโครกรัม/ลบ.ม."
          text={a ? `${a.label} ${dirty ? "ใส่หน้ากากดีกว่า" : "หายใจสบาย"}` : air.failed ? "โหลดค่าฝุ่นไม่ได้" : null}
          badge={pe.length > 0 ? "วันนี้มีพละ" : undefined}
        >
          {air.data ? <AirDetail air={air.data} cls={cls} now={now} /> : <Empty>โหลดค่าฝุ่นไม่ได้</Empty>}
        </Info>

        <Info
          color={f ? `${FERRY_COLOR[f.status]}55` : "#FFF1C9"}
          on={open === "ferry"}
          onClick={() => toggle("ferry")}
          art={
            <svg viewBox="0 0 100 100" className="h-full w-full">
              <FerryArt color={f ? FERRY_COLOR[f.status] : "#fff"} />
            </svg>
          }
          label="เรือข้ามฟาก"
          value={f ? FERRY_TEXT[f.status] : "ยังไม่มีคนแจ้ง"}
          small
          text={f ? `${f.count} คนแจ้งใน 30 นาที` : "อยู่ท่าเรือ? แตะแล้วแจ้งให้เพื่อนรู้"}
        >
          <FerryDetail ferry={ferry} />
        </Info>
      </div>

      <WeekView cls={cls} now={now} />
    </div>
  );
}

function Info({
  color,
  on,
  onClick,
  art,
  label,
  value,
  unit,
  text,
  badge,
  small,
  children,
}: {
  color: string;
  on: boolean;
  onClick: () => void;
  art: ReactNode;
  label: string;
  value: string | null;
  unit?: string;
  text: string | null;
  badge?: string;
  small?: boolean;
  children: ReactNode;
}) {
  return (
    <Card color="#fff" className="!rounded-[26px]">
      <button onClick={onClick} aria-expanded={on} className="flex w-full items-center gap-3 p-3 pr-4 text-left" style={{ background: color }}>
        <span className="h-[68px] w-[68px] shrink-0">{art}</span>
        <span className="min-w-0 flex-1">
          <span className="flex items-center gap-2 text-xs font-bold text-black/60">
            {label}
            {badge && <span className="rounded-full bg-black px-2 py-0.5 text-[10px] text-white">{badge}</span>}
          </span>
          {value === null ? (
            <span className="mt-1 block h-7 w-20 animate-pulse rounded-lg bg-black/10" />
          ) : (
            <span className="flex items-baseline gap-1.5">
              <b className={`leading-tight tabular-nums ${small ? "text-lg" : "text-[1.9rem]"}`}>{value}</b>
              {unit && <span className="text-xs text-black/60">{unit}</span>}
            </span>
          )}
          {text && <span className="block text-sm font-semibold leading-snug">{text}</span>}
        </span>
        <span className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-white transition-transform ${on ? "rotate-45" : ""}`}>
          <Icon name="plus" size={16} />
        </span>
      </button>
      {on && <div className="border-t border-black/10 p-5">{children}</div>}
    </Card>
  );
}

function Empty({ children }: { children: ReactNode }) {
  return <p className="text-sm text-black/55">{children}</p>;
}

/** วงแหวนเปอร์เซ็นต์ (โอกาสฝน) */
function Ring({ pct, color }: { pct: number; color: string }) {
  const r = 38;
  const len = 2 * Math.PI * r;
  return (
    <svg viewBox="0 0 100 100" className="h-full w-full -rotate-90" aria-hidden>
      <circle cx="50" cy="50" r={r} fill="none" stroke="#fff" strokeWidth="16" />
      <circle
        cx="50"
        cy="50"
        r={r}
        fill="none"
        stroke={color}
        strokeWidth="16"
        strokeLinecap="round"
        strokeDasharray={`${(len * Math.min(100, Math.max(2, pct))) / 100} ${len}`}
        style={{ transition: "stroke-dasharray .8s ease" }}
      />
      <circle cx="50" cy="50" r="13" fill={C.ink} />
    </svg>
  );
}

/** มาตรวัดครึ่งวงกลม (ฝุ่น 0-100+) */
function Gauge({ value, color }: { value: number; color: string }) {
  const t = Math.min(1, value / 100);
  const ang = Math.PI * (1 - t);
  return (
    <svg viewBox="0 0 100 100" className="h-full w-full" aria-hidden>
      <path d="M12 64a38 38 0 0 1 76 0" fill="none" stroke="#fff" strokeWidth="16" strokeLinecap="round" />
      <path d="M12 64a38 38 0 0 1 76 0" fill="none" stroke={color} strokeWidth="16" strokeLinecap="round" pathLength={100} strokeDasharray={`${Math.max(1, t * 100)} 100`} />
      <line x1="50" y1="64" x2={50 + 30 * Math.cos(ang)} y2={64 - 30 * Math.sin(ang)} stroke={C.ink} strokeWidth="7" strokeLinecap="round" />
      <circle cx="50" cy="64" r="9" fill={C.ink} />
    </svg>
  );
}
