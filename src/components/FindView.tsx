"use client";

import { useState } from "react";
import { C, Hero } from "./art";
import FreeRooms from "./FreeRooms";
import { Icon } from "./ink";
import TeacherFinder from "./TeacherFinder";

/** หน้า "หา": ครูอยู่ไหน + ห้องว่าง */
export default function FindView({ now }: { now: { dayIndex: number; minutes: number } }) {
  const [mode, setMode] = useState<"teacher" | "room">("teacher");
  const teacher = mode === "teacher";
  return (
    <div className="flex flex-col gap-5">
      <Hero title={teacher ? "ครูอยู่ห้องไหน" : "ห้องไหนว่าง"} color={teacher ? C.lime : C.ink} variant={teacher ? 3 : 0}>
        <div className="grid grid-cols-2 gap-1 rounded-full bg-white p-1 text-[#141414]">
          {(
            [
              ["teacher", "person", "หาครู"],
              ["room", "door", "ห้องว่าง"],
            ] as const
          ).map(([k, icon, label]) => (
            <button
              key={k}
              onClick={() => setMode(k)}
              aria-pressed={mode === k}
              className={`press flex h-10 items-center justify-center gap-1.5 whitespace-nowrap rounded-full px-3 text-sm font-semibold ${mode === k ? "bg-[#141414] text-white" : ""}`}
            >
              <Icon name={icon} size={18} />
              {label}
            </button>
          ))}
        </div>
      </Hero>
      {teacher ? <TeacherFinder now={now} /> : <FreeRooms now={now} />}
    </div>
  );
}
