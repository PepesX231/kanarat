"use client";

import dynamic from "next/dynamic";
import { useMemo, useState } from "react";
import {
  BUILDINGS,
  LEVELS,
  PIER_SHARE,
  TOTAL_STUDENTS,
  edgeLoads,
  hotspots,
  momentsOfDay,
  routeAvoiding,
  walkMinutes,
  type EdgeLoad,
} from "@/lib/campus";
import type { ClassTimetable } from "@/lib/timetable";

const Campus3D = dynamic(() => import("./Campus3D"), {
  ssr: false,
  loading: () => <div className="flex h-[380px] items-center justify-center rounded-2xl bg-blue-50 text-sm text-slate-500">กำลังสร้างโมเดลโรงเรียน…</div>,
});

const DAYS = ["จ.", "อ.", "พ.", "พฤ.", "ศ."];

export default function CrowdView({ cls, now }: { cls: ClassTimetable | null; now: { dayIndex: number; minutes: number } }) {
  const today = now.dayIndex <= 4 ? now.dayIndex : 0;
  const [day, setDay] = useState(today);
  const moments = useMemo(() => momentsOfDay(day), [day]);
  // ค่าเริ่มต้น: ช่วงที่กำลังจะมาถึงของวันนี้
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
  const mine = useMemo(() => (moment && cls ? moment.flows.filter((f) => f.classId === cls.id) : []), [moment, cls]);
  const others = useMemo(() => (moment ? moment.flows.filter((f) => f.classId !== cls?.id) : []), [moment, cls]);
  const walking = moment?.flows.reduce((s, f) => s + f.people, 0) ?? 0;

  // ห้องเรา: ทางปกติ vs ทางเลี่ยง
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

  return (
    <section className="flex flex-col gap-3">
      <div className="rounded-2xl bg-white p-4 shadow-sm">
        <h2 className="text-lg font-bold">โรงเรียน 3 มิติ · ตรงไหนคนจะแน่น</h2>
        <p className="text-sm text-slate-500">
          คำนวณจากตารางเรียนทุกห้อง ว่าตอนเปลี่ยนคาบใครเดินจากไหนไปไหน แล้วนับว่าทางเดินแต่ละช่วงต้องรับกี่คน
        </p>
        <div className="mt-3 flex gap-1.5">
          {DAYS.map((d, i) => (
            <button
              key={d}
              onClick={() => { setDay(i); setPicked(null); }}
              className={`flex-1 rounded-lg py-1.5 text-sm font-semibold ${i === day ? "bg-blue-900 text-white" : "bg-slate-100 text-slate-600"}`}
            >
              {d}
            </button>
          ))}
        </div>
        <div className="-mx-1 mt-2 flex gap-1.5 overflow-x-auto px-1 pb-1">
          {moments.map((m, i) => (
            <button
              key={m.key}
              onClick={() => setPicked(i)}
              className={`shrink-0 rounded-lg px-2.5 py-1.5 text-left ${i === idx ? "bg-blue-900 text-white" : "bg-slate-100 text-slate-700"}`}
            >
              <span className="block font-mono text-sm font-bold">{m.time}</span>
              <span className="block text-[11px] leading-tight opacity-80">{m.label}</span>
            </button>
          ))}
        </div>
      </div>

      <div className="relative">
        <Campus3D loads={loads} flows={others} mine={mine} myPath={myMain?.path.nodes} />
        <div className="pointer-events-none absolute left-2 top-2 rounded-lg bg-white/90 px-2.5 py-1.5 text-xs shadow">
          <b>{moment?.time}</b> {moment?.label} · เดินพร้อมกัน ~{walking.toLocaleString("th-TH")} คน
        </div>
        <div className="pointer-events-none absolute bottom-2 left-2 flex flex-wrap gap-1 rounded-lg bg-white/90 px-2 py-1 text-[11px] shadow">
          {LEVELS.map((l) => (
            <span key={l.label} className="flex items-center gap-1">
              <i className="inline-block h-2.5 w-2.5 rounded-sm" style={{ background: l.color }} />
              {l.label}
            </span>
          ))}
        </div>
        <p className="pointer-events-none absolute right-2 top-2 rounded bg-white/80 px-1.5 text-[10px] text-slate-500">ลากหมุน · บีบซูม</p>
      </div>

      {myMain && advice && cls && (
        <div className="rounded-2xl border-l-4 border-blue-700 bg-white p-4 shadow-sm">
          <p className="text-sm font-semibold text-blue-800">ม.{cls.id} ช่วงนี้</p>
          <p className="mt-1 font-bold">
            {myMain.from.label} → {myMain.to.label}
          </p>
          <p className="mt-1 text-sm text-slate-600">
            เดินประมาณ {advice.normal} นาที
            {advice.worst >= 2 && advice.worstEdge && (
              <> · ผ่าน <b>{advice.worstEdge.name.replace(/ \(ชั้น \d-\d\)/, "")}</b> ที่ <b style={{ color: LEVELS[advice.worst].color }}>{LEVELS[advice.worst].label}</b></>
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
            {hot.map((h) => (
              <li key={h.edge.name} className="flex items-center gap-2 text-sm">
                <i className="inline-block h-3 w-3 shrink-0 rounded-full" style={{ background: LEVELS[h.level].color }} />
                <span className="flex-1">{h.edge.name}</span>
                <span className="text-xs text-slate-500">~{Math.round(h.people).toLocaleString("th-TH")} คน</span>
                <span className="w-16 text-right text-xs font-semibold" style={{ color: LEVELS[h.level].color }}>{LEVELS[h.level].label}</span>
              </li>
            ))}
          </ol>
        )}
      </div>

      <details className="rounded-2xl bg-white p-4 text-xs leading-relaxed text-slate-500 shadow-sm">
        <summary className="cursor-pointer font-semibold text-slate-600">คำนวณยังไง / แม่นแค่ไหน</summary>
        <ul className="mt-2 list-disc pl-4">
          <li>ตำแหน่งอาคารจากแผนผังในคู่มือนักเรียน ปี 2569 ห้องอยู่ชั้นไหนดูจากเลขห้อง (ห้อง 742 = อาคาร 7 ชั้น 4)</li>
          <li>นักเรียน {TOTAL_STUDENTS.toLocaleString("th-TH")} คน (ข้อมูล สพฐ. มิ.ย. 2569) เฉลี่ยห้องละ ~36 คน แต่ละห้องเดินทางที่สั้นที่สุด</li>
          <li>ความแน่นใช้เกณฑ์ Fruin ที่ใช้ออกแบบสถานีรถไฟ: นับคนต่อความกว้างทางเดิน 1 เมตรต่อนาที (บันไดรับคนได้น้อยกว่าทางราบ)</li>
          <li>สมมติว่าพอออดดัง ทุกคนออกจากห้องภายใน 2 นาที (เลิกเรียน 3 นาที, ตอนเช้าทยอยมา 20 นาที) และมาทางเรือ {Math.round(PIER_SHARE * 100)}%</li>
          <li>ยังไม่รู้ว่าแต่ละอาคารมีบันไดกี่ตัวจริง สมมติว่ามี 2 ตัวที่หัว-ท้ายอาคาร · {BUILDINGS.find((b) => b.note)?.note}</li>
          <li>เป็นการคาดการณ์จากตาราง ไม่ใช่กล้องนับคนจริง</li>
        </ul>
      </details>
    </section>
  );
}
