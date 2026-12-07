"use client";

import { useState } from "react";
import { Card, Mascot } from "./art";
import FreeRooms from "./FreeRooms";
import { Icon } from "./ink";
import TeacherFinder from "./TeacherFinder";

/** หน้า "หา": ครูอยู่ไหน + ห้องว่าง */
export default function FindView({ now }: { now: { dayIndex: number; minutes: number } }) {
  const [mode, setMode] = useState<"teacher" | "room">("teacher");
  const teacher = mode === "teacher";
  return (
    <div className="flex flex-col gap-5">
      <Card color={teacher ? "#FFC93C" : "#7DDC8B"} topo className="min-h-[190px] p-5 pr-[40%]">
        <h1 className="relative font-hand text-[2.4rem] leading-[1.05]">{teacher ? "ครูอยู่ห้องไหน?" : "ห้องไหนว่าง?"}</h1>
        <p className="relative mt-1 text-sm font-semibold">{teacher ? "พิมพ์ชื่อครู ดูว่าตอนนี้สอนอยู่ห้องไหน" : "เลือกวันกับคาบ ช่องสีเขียวคือห้องว่าง"}</p>
        <div className="relative z-10 mt-4 inline-flex rounded-full border-2 border-black bg-white p-1">
          {(
            [
              ["teacher", "person", "หาครู"],
              ["room", "door", "ห้องว่าง"],
            ] as const
          ).map(([k, icon, label]) => (
            <button
              key={k}
              onClick={() => setMode(k)}
              className={`flex h-10 items-center gap-1.5 whitespace-nowrap rounded-full px-4 text-sm font-semibold ${mode === k ? "bg-black text-white" : ""}`}
            >
              <Icon name={icon} size={18} />
              {label}
            </button>
          ))}
        </div>
        {teacher ? (
          <Mascot pose="hold" gear={["glasses", "pointer"]} className="pointer-events-none absolute -bottom-2 -right-2 w-[46%] max-w-56" />
        ) : (
          <DoorArt />
        )}
      </Card>
      {teacher ? <TeacherFinder now={now} /> : <FreeRooms now={now} />}
    </div>
  );
}

/** ประตูห้องเปิดอยู่ มีป้าย "ว่าง" + มาสคอตแอบมอง */
function DoorArt() {
  return (
    <svg viewBox="0 0 120 130" className="pointer-events-none absolute -bottom-1 right-3 w-[38%] max-w-48" aria-hidden>
      <g filter="url(#ink)" strokeLinecap="round" strokeLinejoin="round">
        <rect x="14" y="10" width="70" height="118" fill="#3a2a1a" stroke="#000" strokeWidth="5" />
        <path d="M84 10L108 20V122L84 128Z" fill="#C47A3A" stroke="#000" strokeWidth="5" />
        <circle cx="100" cy="72" r="4" fill="#000" />
        <path d="M36 128C36 104 44 92 50 76C56 92 64 104 64 128Z" fill="#000" />
        <ellipse cx="46" cy="100" rx="4" ry="5" fill="#fff" />
        <ellipse cx="56" cy="100" rx="4" ry="5" fill="#fff" />
        <rect x="24" y="22" width="50" height="24" rx="5" fill="#fff" stroke="#000" strokeWidth="4" />
        <text x="49" y="40" fontSize="15" fontWeight="800" textAnchor="middle" fill="#2FB36D">ว่าง</text>
      </g>
    </svg>
  );
}
