"use client";

import { useMemo, useState } from "react";
import { BUILDINGS } from "@/lib/campus";
import { knownRooms, roomUses, type RoomUse } from "@/lib/timetable";
import { SubjectArt, subjectKeyFromName, SUBJECT } from "./art";

type Floor = { floor: number; rooms: string[] };
export type BuildingRooms = { id: string; name: string; color: string; floors: Floor[] };

/** ห้องเรียนที่รู้จักทั้งหมด จัดเป็น อาคาร → ชั้น (ห้อง 532 = อาคาร 5 ชั้น 3) */
export function roomsByBuilding(): BuildingRooms[] {
  const map = new Map<string, Map<number, string[]>>();
  for (const r of knownRooms()) {
    const b = r[0];
    const f = Number(r[1]);
    const known = BUILDINGS.find((x) => x.id === b);
    if (known && (f < 1 || f > known.floors)) continue; // เลขชั้นเกินจำนวนชั้นจริง = อ่านตารางผิด
    if (!map.has(b)) map.set(b, new Map());
    const fl = map.get(b)!;
    fl.set(f, [...(fl.get(f) ?? []), r]);
  }
  return [...map.entries()]
    .map(([id, fl]) => {
      const info = BUILDINGS.find((x) => x.id === id);
      return {
        id,
        name: info?.name ?? `อาคาร ${id}`,
        color: info?.color ?? "#ddd",
        floors: [...fl.entries()].sort((a, b) => b[0] - a[0]).map(([floor, rooms]) => ({ floor, rooms: rooms.sort() })),
      };
    })
    .sort((a, b) => a.id.localeCompare(b.id));
}

function keyOf(u: RoomUse) {
  return subjectKeyFromName(u.subject);
}

/** ผังตึกแบบวาด: ชั้นบนอยู่บน แต่ละช่องคือห้อง ว่าง = เขียว มีคนใช้ = สีวิชา */
export function BuildingCard({ b, uses, onlyFree = false }: { b: BuildingRooms; uses: Map<string, RoomUse>; onlyFree?: boolean }) {
  const [picked, setPicked] = useState<string | null>(null);
  const free = b.floors.reduce((n, f) => n + f.rooms.filter((r) => !uses.has(r)).length, 0);
  const total = b.floors.reduce((n, f) => n + f.rooms.length, 0);
  const pu = picked ? uses.get(picked) : undefined;

  return (
    <div className="overflow-hidden rounded-[26px] border-[3px] border-black bg-white shadow-[5px_5px_0_#000]">
      <div className="flex items-center justify-between gap-2 border-b-[3px] border-black px-4 py-2.5" style={{ background: b.color }}>
        <p className="font-bold">{b.name}</p>
        <p className="shrink-0 rounded-full bg-white px-2.5 py-0.5 text-xs font-bold">
          ว่าง {free}/{total}
        </p>
      </div>
      <div className="flex flex-col gap-1.5 p-3">
        {b.floors.map((f) => (
          <div key={f.floor} className="flex items-stretch gap-2">
            <span className="flex w-10 shrink-0 flex-col items-center justify-center rounded-lg bg-black text-white">
              <span className="text-[9px] leading-none text-white/60">ชั้น</span>
              <b className="text-sm leading-tight">{f.floor}</b>
            </span>
            <div className="flex flex-1 flex-wrap gap-1.5">
              {f.rooms.map((r) => {
                const u = uses.get(r);
                if (onlyFree && u) return <RoomCell key={r} room={r} dim onClick={() => setPicked(r === picked ? null : r)} active={picked === r} />;
                return <RoomCell key={r} room={r} use={u} onClick={() => setPicked(r === picked ? null : r)} active={picked === r} />;
              })}
            </div>
          </div>
        ))}
      </div>
      {picked && (
        <div className="mx-3 mb-3 flex items-center gap-3 rounded-2xl border-2 border-black p-3" style={{ background: pu ? `${SUBJECT[keyOf(pu)].color}88` : "#C9F2D2" }}>
          <svg viewBox="0 0 100 100" className="h-10 w-10 shrink-0" aria-hidden>
            <SubjectArt k={pu ? keyOf(pu) : "home"} />
          </svg>
          <div className="min-w-0 text-sm">
            <p className="font-bold">ห้อง {picked}</p>
            {pu ? (
              <p>
                ม.{pu.classes.join(", ")} · {pu.subject}
                {pu.teacher && pu.teacher !== "ที่ปรึกษา" ? ` · ${pu.teacher}` : ""}
              </p>
            ) : (
              <p>ว่าง ไม่มีคาบเรียนในตาราง</p>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

function RoomCell({ room, use, dim, onClick, active }: { room: string; use?: RoomUse; dim?: boolean; onClick: () => void; active: boolean }) {
  const free = !use && !dim;
  return (
    <button
      onClick={onClick}
      aria-label={`ห้อง ${room} ${free ? "ว่าง" : "มีคนใช้"}`}
      className={`flex min-w-[3.6rem] flex-1 basis-[3.6rem] flex-col items-center rounded-xl border-2 px-1 py-1 leading-tight transition-transform ${
        active ? "-translate-y-0.5 border-black shadow-[2px_2px_0_#000]" : free ? "border-black" : "border-transparent"
      }`}
      style={{ background: free ? "#7DDC8B" : "#ececec" }}
    >
      <b className={`text-sm tabular-nums ${dim ? "text-black/35" : ""}`}>{room}</b>
      <span className={`text-[10px] ${dim ? "text-black/35" : "text-black/70"}`}>{free ? "ว่าง" : use ? `ม.${use.classes[0]}` : "ใช้อยู่"}</span>
    </button>
  );
}

/** ห้องทั้งหมดของทุกตึก ณ วัน/คาบที่เลือก */
export function useRooms(day: number, period: number) {
  const buildings = useMemo(() => roomsByBuilding(), []);
  const uses = useMemo(() => roomUses(day, period), [day, period]);
  return { buildings, uses };
}
