"use client";

import dynamic from "next/dynamic";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  BUILDINGS,
  LEVELS,
  PIER_SHARE,
  TOTAL_STUDENTS,
  edgeLoads,
  floorLoads,
  hotspots,
  momentsOfDay,
  placeOfRoom,
  route,
  routeAvoiding,
  walkMinutes,
  type EdgeLoad,
  type Hotspot,
} from "@/lib/campus";
import type { ClassTimetable } from "@/lib/timetable";
import type { Forecast } from "@/lib/weather";
import type { Focus, Pin } from "./Campus3D";

const Campus3D = dynamic(() => import("./Campus3D"), {
  ssr: false,
  loading: () => <div className="flex h-[440px] items-center justify-center rounded-2xl bg-blue-50 text-sm text-slate-500">กำลังสร้างโมเดลโรงเรียน…</div>,
});

const DAYS = ["จ.", "อ.", "พ.", "พฤ.", "ศ."];
const NO_LOADS = new Map<string, EdgeLoad>();

/** ชื่อสั้นสำหรับหมุดในโมเดล */
function shortName(h: Hotspot) {
  const name = h.edge.name.replace("อาคาร ", "อ.").replace(/^ทางเดิน/, "ทาง");
  if (!h.floors) return name;
  const [a, b] = h.floors;
  return `${name} ชั้น ${a === b ? a : `${a}–${b}`}`;
}

function floorRange(f: [number, number]) {
  return f[0] === f[1] ? `${f[0]}` : `${f[0]}–${f[1]}`;
}

function addDays(isoDate: string, days: number) {
  const d = new Date(`${isoDate}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

export default function CrowdView({ cls, now }: { cls: ClassTimetable | null; now: { dayIndex: number; minutes: number } }) {
  const today = now.dayIndex <= 4 ? now.dayIndex : 0;
  const [day, setDay] = useState(today);
  const moments = useMemo(() => momentsOfDay(day), [day]);
  const upcoming = useMemo(() => {
    if (day !== today || now.dayIndex > 4) return 0;
    const i = moments.findIndex((m) => m.minutes + m.windowMin >= now.minutes);
    return i < 0 ? moments.length - 1 : i;
  }, [day, today, now, moments]);
  const [picked, setPicked] = useState<number | null>(null);
  const idx = Math.min(picked ?? upcoming, moments.length - 1);
  const moment = moments[idx];

  const loads = useMemo(() => (moment ? edgeLoads(moment) : []), [moment]);
  const loadMap = useMemo(() => new Map<string, EdgeLoad>(loads.map((l) => [l.edge.id, l])), [loads]);
  const hot = useMemo(() => hotspots(loads), [loads]);
  const floors = useMemo(() => floorLoads(loads), [loads]);
  const mine = useMemo(() => (moment && cls ? moment.flows.filter((f) => f.classId === cls.id) : []), [moment, cls]);
  const others = useMemo(() => (moment ? moment.flows.filter((f) => f.classId !== cls?.id) : []), [moment, cls]);
  const walking = moment?.flows.reduce((s, f) => s + f.people, 0) ?? 0;
  const pins = useMemo<Pin[]>(
    () => hot.slice(0, 3).map((h, i) => ({ a: h.edge.a, b: h.edge.b, n: i + 1, text: shortName(h), color: LEVELS[h.level].color })),
    [hot],
  );

  // ---- ดูทั้งวันแบบไทม์แลปส์
  const [playing, setPlaying] = useState(false);
  const idxRef = useRef(idx);
  useEffect(() => {
    idxRef.current = idx;
  }, [idx]);
  useEffect(() => {
    if (!playing) return;
    const id = setInterval(() => {
      if (idxRef.current + 1 >= moments.length) setPlaying(false);
      else setPicked(idxRef.current + 1);
    }, 2600);
    return () => clearInterval(id);
  }, [playing, moments.length]);

  // ---- ฝนช่วงนั้น (พยากรณ์มีแค่ 3 วัน)
  const [weather, setWeather] = useState<{ f: Forecast; today: string } | null>(null);
  useEffect(() => {
    let alive = true;
    fetch("/api/weather")
      .then((r) => (r.ok ? r.json() : null))
      .then((f: Forecast | null) => {
        if (alive && f?.hours) setWeather({ f, today: new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Bangkok" }).format(new Date()) });
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, []);
  const rain = useMemo(() => {
    const offset = (day - now.dayIndex + 7) % 7;
    if (!weather || !moment || offset > 2) return null;
    const key = `${addDays(weather.today, offset)}T${String(Math.floor(moment.minutes / 60)).padStart(2, "0")}:00`;
    return weather.f.hours.find((h) => h.time === key)?.rain ?? null;
  }, [weather, day, now.dayIndex, moment]);

  // ---- แตะอาคาร
  const [selected, setSelected] = useState<string | null>(null);
  const selBuilding = BUILDINGS.find((b) => b.id === selected);

  // ---- หาห้อง
  const [query, setQuery] = useState("");
  const found = useMemo(() => {
    const q = query.trim();
    if (q.length < 3) return null;
    const place = placeOfRoom(q);
    if (!place) return { error: true as const };
    const fromGate = route("gate", place.node);
    const fromPier = route("pier", place.node);
    const stair = fromGate.edges.find((e) => e.kind === "stair")?.name.replace(/ \(ชั้น \d-\d\)/, "");
    const focus: Focus = { node: place.node, label: place.label.split(" · ")[0], path: fromGate.nodes };
    return { error: false as const, place, gate: walkMinutes(fromGate, NO_LOADS), pier: walkMinutes(fromPier, NO_LOADS), stair, focus };
  }, [query]);
  const focus = found && !found.error ? found.focus : null;

  // ---- ห้องเรา: ทางปกติ vs ทางเลี่ยง
  const myMain = mine.find((f) => f.to.node !== "gate") ?? mine[0];
  const advice = useMemo(() => {
    if (!myMain) return null;
    const normal = walkMinutes(myMain.path, loadMap);
    const alt = routeAvoiding(myMain.from.node, myMain.to.node, loadMap);
    const altMin = walkMinutes(alt, loadMap);
    const worst = myMain.path.edges.reduce((m, e) => Math.max(m, loadMap.get(e.id)?.level ?? 0), 0);
    const worstEdge = myMain.path.edges.find((e) => (loadMap.get(e.id)?.level ?? 0) === worst);
    const differs = alt.edges.map((e) => e.id).join() !== myMain.path.edges.map((e) => e.id).join();
    const short = (n: string) => n.replace(/ \(ชั้น \d-\d\)/, "").replace(/ ชั้น \d$/, "");
    const usual = new Set(myMain.path.edges.map((e) => short(e.name)));
    const via = [...new Set(alt.edges.map((e) => short(e.name)))].filter((n) => !usual.has(n) && !/ระเบียง/.test(n)).slice(0, 3);
    return { normal, alt, altMin, worst, worstEdge, via, differs: differs && altMin < normal && via.length > 0 };
  }, [myMain, loadMap]);

  // ---- ชั้นที่แน่นที่สุดทั้งโรงเรียน
  const worstFloors = useMemo(() => [...floors.values()].filter((f) => f.level >= 2).sort((a, b) => b.rate - a.rate).slice(0, 5), [floors]);
  const bName = (id: string) => (/^\d$/.test(id) ? `อ.${id}` : "อาคารบริหาร");

  return (
    <section className="flex flex-col gap-3">
      <div className="rounded-2xl bg-white p-4 shadow-sm">
        <h2 className="text-lg font-bold">โรงเรียน 3 มิติ · ตรงไหนคนจะแน่น</h2>
        <p className="text-sm text-slate-500">คำนวณจากตารางเรียนทุกห้อง ว่าตอนเปลี่ยนคาบใครเดินจากไหนไปไหน</p>
        <div className="mt-3 flex gap-1.5">
          {DAYS.map((d, i) => (
            <button
              key={d}
              onClick={() => {
                setDay(i);
                setPicked(null);
                setPlaying(false);
              }}
              className={`flex-1 rounded-lg py-1.5 text-sm font-semibold ${i === day ? "bg-blue-900 text-white" : "bg-slate-100 text-slate-600"}`}
            >
              {d}
            </button>
          ))}
        </div>
        <div className="-mx-1 mt-2 flex gap-1.5 overflow-x-auto px-1 pb-1">
          <button
            onClick={() => {
              if (!playing && idx >= moments.length - 1) setPicked(0);
              setPlaying(!playing);
            }}
            className={`shrink-0 rounded-lg px-2.5 py-1.5 text-sm font-bold ${playing ? "bg-rose-600 text-white" : "bg-amber-400 text-amber-950"}`}
          >
            {playing ? "■ หยุด" : "▶ ทั้งวัน"}
          </button>
          {moments.map((m, i) => (
            <button
              key={m.key}
              onClick={() => {
                setPicked(i);
                setPlaying(false);
              }}
              className={`shrink-0 rounded-lg px-2.5 py-1.5 text-left ${i === idx ? "bg-blue-900 text-white" : "bg-slate-100 text-slate-700"}`}
            >
              <span className="block font-mono text-sm font-bold">{m.time}</span>
              <span className="block text-[11px] leading-tight opacity-80">{m.label}</span>
            </button>
          ))}
        </div>
      </div>

      <div className="relative">
        <Campus3D
          loads={loads}
          flows={others}
          mine={mine}
          myPath={myMain?.path.nodes}
          pins={pins}
          focus={focus}
          selected={selected}
          onPick={setSelected}
          minutes={moment?.minutes ?? 480}
          rain={rain}
        />
        <div className="pointer-events-none absolute left-2 top-2 flex flex-col gap-1">
          <div className="rounded-lg bg-white/95 px-2.5 py-1.5 text-sm shadow">
            <b className="font-mono">{moment?.time}</b> {moment?.label}
            <span className="block text-xs text-slate-500">เดินพร้อมกัน ~{walking.toLocaleString("th-TH")} คน</span>
          </div>
          {rain !== null && rain >= 30 && (
            <div className="w-fit rounded-lg bg-slate-700/90 px-2 py-1 text-xs font-semibold text-white shadow">🌧️ ช่วงนี้ฝนอาจตก {rain}% · ทางไม่มีหลังคาจะแน่นขึ้น</div>
          )}
        </div>
        <div className="pointer-events-none absolute bottom-2 left-2 right-2 flex flex-wrap items-center gap-x-2 gap-y-1 rounded-lg bg-white/95 px-2 py-1.5 text-xs shadow">
          {LEVELS.map((l) => (
            <span key={l.label} className="flex items-center gap-1">
              <i className="inline-block h-3 w-3 rounded-sm" style={{ background: l.color }} />
              {l.label}
            </span>
          ))}
          <span className="text-slate-500">· สีพื้นแต่ละชั้น = ชั้นนั้นแน่นแค่ไหน</span>
        </div>
        <p className="pointer-events-none absolute right-2 top-2 rounded bg-white/85 px-1.5 py-0.5 text-[11px] text-slate-600">
          ลากหมุน · บีบซูม · <b>แตะอาคาร</b>
        </p>
      </div>

      {selBuilding && (
        <div className="rounded-2xl bg-white p-4 shadow-sm">
          <div className="flex items-center justify-between gap-2">
            <p className="font-bold">
              {selBuilding.name}{" "}
              <span className="text-sm font-normal text-slate-500">
                · {moment?.time} {moment?.label}
              </span>
            </p>
            <button onClick={() => setSelected(null)} className="shrink-0 rounded-lg bg-slate-100 px-2 py-1 text-xs text-slate-600">
              ปิด
            </button>
          </div>
          <ol className="mt-2 flex flex-col gap-1">
            {Array.from({ length: selBuilding.floors }, (_, i) => selBuilding.floors - i).map((f) => {
              const fl = floors.get(`${selBuilding.id}-${f}`);
              const lv = fl?.level ?? 0;
              return (
                <li key={f} className="flex items-center gap-2 rounded-lg px-2 py-1.5 text-sm" style={{ background: fl ? `${LEVELS[lv].color}22` : "#f8fafc" }}>
                  <b className="w-12 shrink-0">ชั้น {f}</b>
                  <i className="inline-block h-3 w-3 shrink-0 rounded-full" style={{ background: fl ? LEVELS[lv].color : "#cbd5e1" }} />
                  <span className="flex-1 text-slate-700">{fl ? `${LEVELS[lv].label} · ${fl.worst}` : "ไม่มีคนเดินผ่าน"}</span>
                  {fl && <span className="text-xs text-slate-500">~{fl.people.toLocaleString("th-TH")} คน</span>}
                </li>
              );
            })}
          </ol>
          {selBuilding.note && <p className="mt-2 text-xs text-amber-700">⚠️ {selBuilding.note}</p>}
        </div>
      )}

      {myMain && advice && cls && (
        <div className="rounded-2xl border-l-4 border-blue-700 bg-white p-4 shadow-sm">
          <p className="text-sm font-semibold text-blue-800">ม.{cls.id} ช่วงนี้ (เส้นสีน้ำเงินในโมเดล)</p>
          <p className="mt-1 font-bold">
            {myMain.from.label} → {myMain.to.label}
          </p>
          <p className="mt-1 text-sm text-slate-600">
            เดินประมาณ {advice.normal} นาที
            {advice.worst >= 2 && advice.worstEdge && (
              <>
                {" "}
                · ผ่าน <b>{advice.worstEdge.name}</b> ที่ <b style={{ color: LEVELS[advice.worst].color }}>{LEVELS[advice.worst].label}</b>
              </>
            )}
          </p>
          {advice.differs && (
            <p className="mt-2 rounded-lg bg-blue-50 p-2 text-sm text-blue-900">
              💡 ทางเลี่ยง: ไปทาง {advice.via.join(" → ")} ใช้เวลาราว {advice.altMin} นาที (ทางปกติ {advice.normal} นาที)
            </p>
          )}
          {!advice.differs && advice.worst >= 3 && (
            <p className="mt-2 rounded-lg bg-amber-50 p-2 text-sm text-amber-900">💡 ไม่มีทางเลี่ยงที่เร็วกว่า ลองเก็บของให้เสร็จก่อนหมดคาบ แล้วออกเป็นกลุ่มแรก ๆ</p>
          )}
        </div>
      )}

      <div className="rounded-2xl bg-white p-4 shadow-sm">
        <p className="font-bold">จุดที่จะแน่นที่สุดช่วงนี้</p>
        {hot.length === 0 ? (
          <p className="mt-1 text-sm text-slate-500">ช่วงนี้ไม่มีจุดไหนแน่นเป็นพิเศษ 👍</p>
        ) : (
          <ol className="mt-2 flex flex-col gap-1.5">
            {hot.map((h, i) => (
              <li key={h.edge.name} className="flex items-center gap-2 text-sm">
                <span
                  className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[11px] font-bold text-white"
                  style={{ background: i < 3 ? LEVELS[h.level].color : "#94a3b8" }}
                >
                  {i + 1}
                </span>
                <span className="flex-1">
                  {h.edge.name}
                  {h.floors && <span className="text-slate-500"> · ชั้น {floorRange(h.floors)}</span>}
                </span>
                <span className="text-xs text-slate-500">~{Math.round(h.people).toLocaleString("th-TH")} คน</span>
                <span className="w-14 text-right text-xs font-semibold" style={{ color: LEVELS[h.level].color }}>
                  {LEVELS[h.level].label}
                </span>
              </li>
            ))}
          </ol>
        )}
        {worstFloors.length > 0 && (
          <>
            <p className="mt-3 text-sm font-semibold text-slate-700">ชั้นที่แน่นที่สุด (แตะเพื่อดูทั้งอาคาร)</p>
            <div className="mt-1 flex flex-wrap gap-1.5">
              {worstFloors.map((f) => (
                <button
                  key={`${f.building}-${f.floor}`}
                  onClick={() => setSelected(f.building)}
                  className="rounded-full px-2.5 py-1 text-xs font-semibold text-slate-900"
                  style={{ background: `${LEVELS[f.level].color}40` }}
                >
                  {bName(f.building)} ชั้น {f.floor} · {LEVELS[f.level].label}
                </button>
              ))}
            </div>
          </>
        )}
      </div>

      <div className="rounded-2xl bg-white p-4 shadow-sm">
        <p className="font-bold">🔎 ห้องนี้อยู่ตรงไหน</p>
        <p className="text-sm text-slate-500">สำหรับนักเรียนใหม่ ผู้ปกครอง หรือหาห้องสอบ</p>
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          inputMode="numeric"
          placeholder="พิมพ์เลขห้อง เช่น 742, 315"
          className="mt-2 w-full rounded-xl border border-slate-200 px-3 py-2 text-base outline-none focus:border-violet-500"
        />
        {found?.error && <p className="mt-2 text-sm text-rose-600">ไม่พบห้องนี้ ลองพิมพ์เลข 3 หลัก (อาคาร-ชั้น-ห้อง)</p>}
        {found && !found.error && (
          <div className="mt-2 rounded-xl bg-violet-50 p-3 text-sm text-violet-950">
            <p className="font-bold">{found.place.label}</p>
            <p className="mt-1">
              เส้นสีม่วงในโมเดล: จากประตูหน้าเดิน ~{found.gate} นาที · จากท่าเรือ ~{found.pier} นาที
            </p>
            {found.stair && <p className="mt-0.5">ขึ้น{found.stair}</p>}
          </div>
        )}
      </div>

      <details className="rounded-2xl bg-white p-4 text-xs leading-relaxed text-slate-500 shadow-sm">
        <summary className="cursor-pointer font-semibold text-slate-600">คำนวณยังไง / แม่นแค่ไหน</summary>
        <ul className="mt-2 list-disc pl-4">
          <li>ตำแหน่งอาคารจากแผนผังในคู่มือนักเรียน ปี 2569 ห้องอยู่ชั้นไหนดูจากเลขห้อง (ห้อง 742 = อาคาร 7 ชั้น 4)</li>
          <li>นักเรียน {TOTAL_STUDENTS.toLocaleString("th-TH")} คน (ข้อมูล สพฐ. มิ.ย. 2569) เฉลี่ยห้องละ ~36 คน แต่ละห้องเดินทางที่สั้นที่สุด</li>
          <li>ความแน่นใช้เกณฑ์ Fruin ที่ใช้ออกแบบสถานีรถไฟ: นับคนต่อความกว้างทางเดิน 1 เมตรต่อนาที (บันไดรับคนได้น้อยกว่าทางราบ)</li>
          <li>สีพื้นแต่ละชั้น = จุดที่แน่นที่สุดของชั้นนั้น (ระเบียง หรือบันไดที่ขึ้นลงชั้นนั้น)</li>
          <li>สมมติว่าพอออดดัง ทุกคนออกจากห้องภายใน 2 นาที (เลิกเรียน 3 นาที, ตอนเช้าทยอยมา 20 นาที) และมาทางเรือ {Math.round(PIER_SHARE * 100)}%</li>
          <li>ยังไม่รู้ว่าแต่ละอาคารมีบันไดกี่ตัวจริง สมมติว่ามี 2 ตัวที่หัว-ท้ายอาคาร · {BUILDINGS.find((b) => b.note)?.note}</li>
          <li>บ้าน ต้นไม้ รถ เรือรอบโรงเรียนวาดไว้ให้ดูเป็นบรรยากาศ ไม่ใช่ตำแหน่งจริง</li>
          <li>เป็นการคาดการณ์จากตาราง ไม่ใช่กล้องนับคนจริง</li>
        </ul>
      </details>
    </section>
  );
}
