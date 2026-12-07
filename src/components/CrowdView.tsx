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
import { C, Card, Hero } from "./art";
import { Icon } from "./ink";
import { BuildingCard, useRooms } from "./RoomGrid";
import { DayStrip } from "./WeekView";

const Campus3D = dynamic(() => import("./Campus3D"), {
  ssr: false,
  loading: () => <div className="flex h-[440px] items-center justify-center bg-[#cfe8ff] font-hand font-bold text-xl text-black/40">กำลังสร้างโรงเรียน…</div>,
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
    const focus: Focus = { node: place.node, label: place.label, path: fromGate.nodes };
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

  const bName = (id: string) => (/^\d$/.test(id) ? `อ.${id}` : "อาคารบริหาร");

  return (
    <section className="flex flex-col gap-4">
      <Hero title="คนแน่นตรงไหน" color={C.sky} variant={1} />
      <DayStrip
        day={day}
        today={now.dayIndex <= 4 ? now.dayIndex : undefined}
        onPick={(i) => {
          setDay(i);
          setPicked(null);
          setPlaying(false);
        }}
      />
      {/* เลือกเวลา: ลากแถบ (ไม่มีแถวเลื่อนข้าง) */}
      <div className="flex items-center gap-3 rounded-[26px] bg-white p-3 pr-4">
        <button
          onClick={() => {
            if (!playing && idx >= moments.length - 1) setPicked(0);
            setPlaying(!playing);
          }}
          aria-label={playing ? "หยุดเล่นทั้งวัน" : "เล่นทั้งวัน"}
          className="press flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-[#1D1D1F] text-white"
        >
          <Icon name={playing ? "pause" : "play"} size={20} />
        </button>
        <div className="min-w-0 flex-1">
          <div className="flex items-baseline gap-2">
            <b className="font-hand font-bold text-2xl leading-none tabular-nums">{moment?.time}</b>
            <span className="truncate text-sm font-semibold text-black/60">{moment?.label}</span>
          </div>
          <div className="relative mt-1 h-11">
            <div className="absolute inset-x-[15px] top-1/2 h-2 -translate-y-1/2 rounded-full bg-[#ECE6DB]">
              <div className="h-full rounded-full bg-[#F3B63F] transition-[width]" style={{ width: `${(idx / Math.max(1, moments.length - 1)) * 100}%` }} />
            </div>
            <div className="absolute inset-x-[15px] top-1/2 flex -translate-y-1/2 justify-between" aria-hidden>
              {moments.map((m, i) => (
                <i key={m.key} className={`h-2 w-2 rounded-full ${i <= idx ? "bg-[#1D1D1F]" : "bg-black/20"}`} />
              ))}
            </div>
            <span
              className="pointer-events-none absolute top-1/2 h-8 w-8 -translate-x-1/2 -translate-y-1/2 rounded-full border-[5px] border-white bg-[#1D1D1F] transition-[left]"
              style={{ left: `calc(15px + (100% - 30px) * ${idx / Math.max(1, moments.length - 1)})` }}
              aria-hidden
            />
            <input
              type="range"
              min={0}
              max={Math.max(0, moments.length - 1)}
              step={1}
              value={idx}
              onChange={(e) => {
                setPicked(Number(e.target.value));
                setPlaying(false);
              }}
              aria-label="เลือกเวลา"
              aria-valuetext={moment ? `${moment.time} ${moment.label}` : undefined}
              className="scrub absolute inset-0"
            />
          </div>
        </div>
      </div>

      <div className="relative overflow-hidden rounded-[28px]">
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
        <div className="pointer-events-none absolute left-3 top-3 flex flex-col items-start gap-1.5">
          {rain !== null && rain >= 30 && (
            <span className="flex items-center gap-1.5 rounded-full bg-black px-3 py-1.5 text-sm font-semibold text-white">
              <Icon name="rain" size={16} /> {rain}%
            </span>
          )}
        </div>
      </div>

      <div className="-mt-1 px-1">
        <div className="flex h-2.5 overflow-hidden rounded-full" aria-hidden>
          {LEVELS.map((l) => (
            <i key={l.label} className="flex-1" style={{ background: l.color }} />
          ))}
        </div>
        <div className="mt-1 flex text-[11px] font-semibold text-black/55">
          {LEVELS.map((l) => (
            <span key={l.label} className="flex-1 text-center">
              {l.label}
            </span>
          ))}
        </div>
        <p className="mt-2 flex items-center gap-1.5 text-xs text-black/55">
          <Icon name="people" size={14} />
          เดินอยู่ราว {walking.toLocaleString("th-TH")} คน
        </p>
      </div>

      {selBuilding && (
        <div className="flex flex-col gap-3">
          <div className="flex items-center justify-between gap-2 px-1">
            <p className="font-hand font-bold text-[1.7rem] leading-tight">ผังห้อง ตอน {moment?.time}</p>
            <button onClick={() => setSelected(null)} aria-label="ปิด" className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-white">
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
                <span key={f} className="flex items-center gap-1.5 rounded-full bg-white px-3 py-1 text-xs font-semibold">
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
        <Card color={C.ink} className="p-5 text-white">
          <div className="flex flex-wrap gap-1.5">
            <span className="rounded-full bg-white/15 px-3 py-1 text-xs font-semibold">ทางของ ม.{cls.id}</span>
            <span className="flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-xs font-semibold">
              <i className="h-2 w-4 rounded-full bg-[#3B82F6]" /> เส้นน้ำเงินในแผนที่
            </span>
          </div>
          <p className="mt-3 font-hand text-2xl font-bold leading-tight">
            {myMain.from.label} → {myMain.to.label}
          </p>
          <div className="mt-3 flex items-center gap-2">
            <span className="flex items-center gap-1.5 rounded-full bg-[#F3B63F] px-3 py-1.5 text-sm font-bold text-black">
              <Icon name="clock" size={16} /> {advice.normal} นาที
            </span>
            {advice.worst >= 2 && advice.worstEdge && (
              <span className="flex min-w-0 items-center gap-1.5 rounded-full px-3 py-1.5 text-sm font-semibold text-black" style={{ background: LEVELS[advice.worst].color }}>
                <span className="truncate">{advice.worstEdge.name}</span>
              </span>
            )}
          </div>
          {advice.differs && (
            <div className="mt-3 flex items-center gap-3 rounded-[20px] bg-white px-4 py-3 text-black">
              <Icon name="swap" size={20} className="shrink-0" />
              <span className="min-w-0 flex-1 text-sm font-semibold">เลี่ยงทาง {advice.via.join(" → ")}</span>
              <b className="shrink-0 tabular-nums">{advice.altMin} นาที</b>
            </div>
          )}
          {!advice.differs && advice.worst >= 3 && (
            <p className="mt-3 rounded-[20px] bg-white px-4 py-3 text-sm font-semibold text-black">ไม่มีทางเลี่ยง ออกจากห้องเป็นกลุ่มแรก</p>
          )}
        </Card>
      )}

      <Card color={C.white} className="p-5">
        <p className="font-hand text-2xl font-bold">แน่นสุดตอนนี้</p>
        {hot.length === 0 ? (
          <p className="mt-2 text-sm font-semibold text-black/50">โล่งทั้งโรงเรียน</p>
        ) : (
          <ol className="mt-3 flex flex-col gap-3">
            {hot.slice(0, 5).map((h, i) => (
              <li key={h.edge.name}>
                <div className="flex items-baseline gap-2 text-sm">
                  <b className="w-4 shrink-0 tabular-nums">{i + 1}</b>
                  <span className="min-w-0 flex-1 truncate font-semibold">{h.edge.name}</span>
                  {h.floors && <span className="shrink-0 rounded-full bg-[#F7F2EA] px-2 text-xs font-semibold">ชั้น {floorRange(h.floors)}</span>}
                  <span className="shrink-0 text-xs tabular-nums text-black/50">{Math.round(h.people).toLocaleString("th-TH")} คน</span>
                </div>
                <div className="ml-6 mt-1.5 h-3 overflow-hidden rounded-full bg-[#F7F2EA]">
                  <div
                    className="h-full rounded-full transition-[width] duration-500"
                    style={{ width: `${Math.max(6, (h.people / Math.max(1, ...hot.slice(0, 5).map((x) => x.people))) * 100)}%`, background: LEVELS[h.level].color }}
                  />
                </div>
              </li>
            ))}
          </ol>
        )}

        {/* ทุกตึก ทุกชั้นในภาพเดียว: แท่งตึก สีตามความแน่นของทางเดินชั้นนั้น แตะเพื่อดูผังห้อง */}
        <p className="mt-6 text-sm font-bold">ทางเดินแต่ละชั้น</p>
        <div className="mt-2 grid grid-cols-8 items-end gap-1.5">
          {BUILDINGS.map((b) => (
            <button
              key={b.id}
              onClick={() => setSelected(selected === b.id ? null : b.id)}
              aria-label={`ดูผังห้อง ${b.name}`}
              aria-pressed={selected === b.id}
              className="press flex flex-col items-stretch gap-1"
            >
              <span className={`flex flex-col gap-[3px] rounded-[10px] p-[3px] ${selected === b.id ? "bg-[#1D1D1F]" : "bg-[#F7F2EA]"}`}>
                {Array.from({ length: b.floors }, (_, i) => b.floors - i).map((f) => {
                  const fl = floors.get(b.id + "-" + f);
                  return <i key={f} className="h-[14px] rounded-[5px]" style={{ background: fl ? LEVELS[fl.level].color : "#fff" }} />;
                })}
              </span>
              <span className="text-center text-[11px] font-bold">{bName(b.id).replace("อาคารบริหาร", "บริหาร")}</span>
            </button>
          ))}
        </div>
      </Card>

      <div>
        <label className="flex h-14 items-center gap-3 rounded-full bg-white px-5">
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
        {found?.error && <p className="mt-2 px-2 text-sm font-semibold">ไม่พบห้องนี้ ลองพิมพ์เลข 3 หลัก</p>}
        {found && !found.error && (
          <Card color={C.lilac} className="rise mt-3 p-5 text-white">
            <p className="font-hand text-2xl font-bold leading-tight">{found.place.label}</p>
            {found.place.sub && <p className="text-sm font-semibold text-white/80">{found.place.sub}</p>}
            <div className="mt-3 grid grid-cols-2 gap-2 text-black">
              <span className="flex flex-col rounded-[18px] bg-white px-3 py-2">
                <span className="flex items-center gap-1 text-xs font-semibold text-black/55">
                  <Icon name="door" size={14} /> จากประตูหน้า
                </span>
                <b className="text-xl tabular-nums">{found.gate} นาที</b>
              </span>
              <span className="flex flex-col rounded-[18px] bg-white px-3 py-2">
                <span className="flex items-center gap-1 text-xs font-semibold text-black/55">
                  <Icon name="boat" size={14} /> จากท่าเรือ
                </span>
                <b className="text-xl tabular-nums">{found.pier} นาที</b>
              </span>
              {found.stair && (
                <span className="col-span-2 flex items-center gap-2 rounded-[18px] bg-white px-3 py-2 text-sm font-semibold">
                  <Icon name="stairs" size={16} /> {found.stair}
                </span>
              )}
            </div>
          </Card>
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
          <li>ยังไม่รู้ว่าแต่ละอาคารมีบันไดกี่ตัวจริง สมมติว่ามี 2 ตัวที่หัว-ท้ายอาคาร</li>
          <li>{BUILDINGS.find((b) => b.note)?.note}</li>
          <li>บ้าน ต้นไม้ รถ เรือรอบโรงเรียนวาดไว้ให้ดูเป็นบรรยากาศ ไม่ใช่ตำแหน่งจริง</li>
          <li>ลานหน้าเสาธงวาดเป็นลานใต้โดมที่มีเส้นสนามบาส สนามฟุตซอล คำว่า &ldquo;คณะราษฎร์&rdquo; และเวที ตามที่นักเรียนเล่า ยังไม่ได้เทียบกับรูปถ่ายจริง</li>
          <li>เป็นการคาดการณ์จากตาราง ไม่ใช่กล้องนับคนจริง</li>
        </ul>
      </details>
    </section>
  );
}
