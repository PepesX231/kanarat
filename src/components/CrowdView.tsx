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
import { periodIndexAt, type ClassTimetable } from "@/lib/timetable";
import type { Forecast } from "@/lib/weather";
import type { Focus, Pin } from "./Campus3D";
import { Card, Mascot } from "./art";
import { Icon } from "./ink";
import { BuildingCard, useRooms } from "./RoomGrid";
import { DayStrip } from "./WeekView";

const Campus3D = dynamic(() => import("./Campus3D"), {
  ssr: false,
  loading: () => <div className="flex h-[440px] items-center justify-center bg-[#cfe8ff] font-hand text-xl text-black/40">กำลังสร้างโรงเรียน…</div>,
});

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
  const period = moment ? periodIndexAt(moment.minutes + 3) : -1;
  const { buildings: roomB, uses } = useRooms(day, period);
  const selRooms = roomB.find((b) => b.id === selected);
  const rooms3d = useMemo(
    () => selRooms?.floors.flatMap((f) => f.rooms.map((room) => ({ room, floor: f.floor, color: uses.has(room) ? "#d4d4d8" : "#3fcf6a" }))),
    [selRooms, uses],
  );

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
    <section className="flex flex-col gap-4">
      <Card color="#7DB3FF" topo className="min-h-[150px] p-5 pr-[38%]">
        <h1 className="relative font-hand text-[2.3rem] leading-[1.05]">คนแน่นตรงไหน?</h1>
        <p className="relative mt-1 text-sm font-semibold">แผนที่ 3 มิติ หมุนได้ แตะตึกเพื่อดูทุกห้อง เลือกเวลาดูทางเดินช่วงเปลี่ยนคาบ</p>
        <Mascot pose="point" className="pointer-events-none absolute -bottom-3 -right-3 w-[42%] max-w-52" />
      </Card>
      <DayStrip
        day={day}
        today={now.dayIndex <= 4 ? now.dayIndex : undefined}
        onPick={(i) => {
          setDay(i);
          setPicked(null);
          setPlaying(false);
        }}
      />
      <div className="no-scrollbar -mx-4 -mt-1 flex items-center gap-1.5 overflow-x-auto px-4">
        <button
          onClick={() => {
            if (!playing && idx >= moments.length - 1) setPicked(0);
            setPlaying(!playing);
          }}
          aria-label={playing ? "หยุดเล่นทั้งวัน" : "เล่นทั้งวัน"}
          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border-2 border-black bg-coral"
        >
          <Icon name={playing ? "pause" : "play"} size={18} />
        </button>
        {moments.map((m, i) => (
          <button
            key={m.key}
            onClick={() => {
              setPicked(i);
              setPlaying(false);
            }}
            className={`h-11 shrink-0 rounded-full border-2 border-black px-3.5 text-sm font-semibold tabular-nums ${i === idx ? "bg-black text-white" : "bg-white"}`}
          >
            {m.time}
          </button>
        ))}
      </div>

      <div className="relative overflow-hidden rounded-[28px] border-[3px] border-black shadow-[5px_5px_0_#000]">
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
          rooms={rooms3d}
        />
        {/* บนโมเดลเหลือแค่ป้ายเวลา ที่เหลือย้ายลงข้างล่าง */}
        <div className="pointer-events-none absolute left-3 top-3 flex flex-col items-start gap-1.5">
          <span className="rounded-full border-2 border-black bg-white px-3 py-1.5 text-sm font-semibold">
            <span className="tabular-nums">{moment?.time}</span> {moment?.label}
          </span>
          {rain !== null && rain >= 30 && (
            <span className="flex items-center gap-1.5 rounded-full bg-black px-3 py-1.5 text-sm font-semibold text-white">
              <Icon name="rain" size={16} /> {rain}%
            </span>
          )}
        </div>
      </div>

      <div className="-mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 px-1 text-xs text-black/60">
        {LEVELS.map((l) => (
          <span key={l.label} className="flex items-center gap-1">
            <i className="h-2.5 w-2.5 rounded-full" style={{ background: l.color }} />
            {l.label}
          </span>
        ))}
        <span className="ml-auto flex items-center gap-1">
          <Icon name="people" size={14} />~{walking.toLocaleString("th-TH")}
        </span>
      </div>

      {selBuilding && (
        <div className="flex flex-col gap-3">
          <div className="flex items-center justify-between gap-2 px-1">
            <p className="font-hand text-[1.7rem] leading-tight">ผังห้อง ตอน {moment?.time}</p>
            <button onClick={() => setSelected(null)} aria-label="ปิด" className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border-2 border-black bg-white">
              <Icon name="close" size={16} />
            </button>
          </div>
          {selRooms ? (
            <BuildingCard b={selRooms} uses={uses} />
          ) : (
            <p className="px-1 text-sm text-black/55">ไม่มีห้องเรียนของอาคารนี้ในตาราง</p>
          )}
          <div className="flex flex-wrap gap-1.5">
            {Array.from({ length: selBuilding.floors }, (_, i) => selBuilding.floors - i).map((f) => {
              const fl = floors.get(selBuilding.id + "-" + f);
              const lv = fl?.level ?? 0;
              return (
                <span key={f} className="flex items-center gap-1.5 rounded-full border-2 border-black bg-white px-3 py-1 text-xs font-semibold">
                  <i className="h-2.5 w-2.5 rounded-full" style={{ background: fl ? LEVELS[lv].color : "#d4d4d4" }} />
                  ทางเดินชั้น {f}: {fl ? LEVELS[lv].label : "โล่ง"}
                </span>
              );
            })}
          </div>
          {selBuilding.note && <p className="px-1 text-xs text-black/50">{selBuilding.note}</p>}
        </div>
      )}

      {myMain && advice && cls && (
        <Card color="#111" className="p-5 text-white">
          <p className="text-sm text-white/60">ม.{cls.id} · เส้นน้ำเงินในแผนที่</p>
          <p className="mt-1 font-hand text-2xl leading-tight">
            {myMain.from.label} → {myMain.to.label}
          </p>
          <p className="mt-1 flex items-center gap-1.5 text-sm">
            <Icon name="clock" size={16} /> {advice.normal} นาที
            {advice.worst >= 2 && advice.worstEdge && (
              <span className="flex items-center gap-1.5 truncate">
                · <i className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: LEVELS[advice.worst].color }} />
                {advice.worstEdge.name}
              </span>
            )}
          </p>
          {advice.differs && (
            <p className="mt-3 flex items-start gap-2 rounded-2xl bg-white px-3 py-2.5 text-sm text-black">
              <Icon name="swap" size={18} className="mt-0.5 shrink-0" />
              <span>
                เลี่ยงทาง {advice.via.join(" → ")} · {advice.altMin} นาที
              </span>
            </p>
          )}
          {!advice.differs && advice.worst >= 3 && <p className="mt-3 rounded-2xl bg-white px-3 py-2.5 text-sm text-black">ไม่มีทางเลี่ยง · ออกจากห้องเป็นกลุ่มแรก</p>}
        </Card>
      )}

      <div>
        <p className="mb-1 px-1 font-hand text-2xl">แน่นสุดตอนนี้</p>
        {hot.length === 0 ? (
          <p className="px-1 text-sm text-black/50">โล่งทั้งโรงเรียน</p>
        ) : (
          <ol className="flex flex-col gap-2">
            {hot.slice(0, 5).map((h, i) => (
              <li key={h.edge.name} className="flex items-center gap-3 rounded-2xl border-2 border-black bg-white px-3 py-2.5 text-sm">
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-bold text-white" style={{ background: LEVELS[h.level].color }}>
                  {i + 1}
                </span>
                <span className="min-w-0 flex-1 truncate">
                  {h.edge.name}
                  {h.floors && <span className="text-black/50"> · ชั้น {floorRange(h.floors)}</span>}
                </span>
                <span className="text-xs tabular-nums text-black/50">~{Math.round(h.people).toLocaleString("th-TH")}</span>
              </li>
            ))}
          </ol>
        )}
        {worstFloors.length > 0 && (
          <div className="no-scrollbar -mx-4 mt-2 flex gap-1.5 overflow-x-auto px-4">
            {worstFloors.map((f) => (
              <button
                key={`${f.building}-${f.floor}`}
                onClick={() => setSelected(f.building)}
                className="flex h-9 shrink-0 items-center gap-1.5 rounded-full border-2 border-black bg-white px-3 text-xs font-semibold"
              >
                <i className="h-2.5 w-2.5 rounded-full" style={{ background: LEVELS[f.level].color }} />
                {bName(f.building)} ชั้น {f.floor}
              </button>
            ))}
          </div>
        )}
      </div>

      <div>
        <label className="flex h-14 items-center gap-3 rounded-full border-[3px] border-black bg-white px-5 shadow-[4px_4px_0_#000]">
          <Icon name="door" size={22} />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            inputMode="numeric"
            placeholder="หาห้อง เช่น 742"
            aria-label="หาห้อง"
            className="min-w-0 flex-1 bg-transparent text-[17px] outline-none placeholder:text-black/35"
          />
        </label>
        {found?.error && <p className="mt-2 px-2 text-sm">ไม่พบห้องนี้ · ใช้เลข 3 หลัก</p>}
        {found && !found.error && (
          <div className="mt-3 rounded-[28px] border-[3px] border-black bg-[#B9A2FF] p-5 shadow-[5px_5px_0_#000]">
            <p className="font-hand text-2xl leading-tight">{found.place.label}</p>
            <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-sm">
              <span className="flex items-center gap-1.5">
                <Icon name="door" size={16} /> ประตูหน้า {found.gate} นาที
              </span>
              <span className="flex items-center gap-1.5">
                <Icon name="boat" size={16} /> ท่าเรือ {found.pier} นาที
              </span>
              {found.stair && (
                <span className="flex items-center gap-1.5">
                  <Icon name="stairs" size={16} /> {found.stair}
                </span>
              )}
            </div>
          </div>
        )}
      </div>

      <details className="px-1 text-xs leading-relaxed text-black/50">
        <summary className="flex cursor-pointer items-center gap-1.5 font-semibold text-black/60">
          <Icon name="info" size={16} /> คำนวณยังไง
        </summary>
        <ul className="mt-2 list-disc pl-4">
          <li>ตำแหน่งอาคารจากแผนผังในคู่มือนักเรียน ปี 2569 ห้องอยู่ชั้นไหนดูจากเลขห้อง (ห้อง 742 = อาคาร 7 ชั้น 4)</li>
          <li>นักเรียน {TOTAL_STUDENTS.toLocaleString("th-TH")} คน (ข้อมูล สพฐ. มิ.ย. 2569) เฉลี่ยห้องละ ~36 คน แต่ละห้องเดินทางที่สั้นที่สุด</li>
          <li>ความแน่นใช้เกณฑ์ Fruin ที่ใช้ออกแบบสถานีรถไฟ: นับคนต่อความกว้างทางเดิน 1 เมตรต่อนาที (บันไดรับคนได้น้อยกว่าทางราบ)</li>
          <li>สีพื้นแต่ละชั้น = จุดที่แน่นที่สุดของชั้นนั้น (ระเบียง หรือบันไดที่ขึ้นลงชั้นนั้น)</li>
          <li>สมมติว่าพอออดดัง ทุกคนออกจากห้องภายใน 2 นาที (เลิกเรียน 3 นาที, ตอนเช้าทยอยมา 20 นาที) และมาทางเรือ {Math.round(PIER_SHARE * 100)}%</li>
          <li>ยังไม่รู้ว่าแต่ละอาคารมีบันไดกี่ตัวจริง สมมติว่ามี 2 ตัวที่หัว-ท้ายอาคาร · {BUILDINGS.find((b) => b.note)?.note}</li>
          <li>บ้าน ต้นไม้ รถ เรือรอบโรงเรียนวาดไว้ให้ดูเป็นบรรยากาศ ไม่ใช่ตำแหน่งจริง</li>
          <li>ลานหน้าเสาธงวาดเป็นลานใต้โดมที่มีเส้นสนามบาส สนามฟุตซอล คำว่า &ldquo;คณะราษฎร์&rdquo; และเวที ตามที่นักเรียนเล่า ยังไม่ได้เทียบกับรูปถ่ายจริง</li>
          <li>เป็นการคาดการณ์จากตาราง ไม่ใช่กล้องนับคนจริง</li>
        </ul>
      </details>
    </section>
  );
}
