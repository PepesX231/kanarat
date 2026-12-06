"use client";

import { useState } from "react";
import FreeRooms from "./FreeRooms";
import { Doodle, Icon, Poster } from "./ink";
import TeacherFinder from "./TeacherFinder";

/** หน้า "หา": ครูอยู่ไหน + ห้องว่าง */
export default function FindView({ now }: { now: { dayIndex: number; minutes: number } }) {
  const [mode, setMode] = useState<"teacher" | "room">("teacher");
  return (
    <div className="flex flex-col gap-5">
      <Poster character={mode === "teacher" ? <Doodle hair="bun" glasses /> : <Doodle hair="cap" mouth="o" />}>
        <h1 className="font-hand text-[2.6rem] leading-[1.05]">{mode === "teacher" ? "ครูอยู่ไหน?" : "ห้องไหนว่าง?"}</h1>
        <div className="mt-4 inline-flex rounded-full bg-white p-1">
          {(
            [
              ["teacher", "person", "ครู"],
              ["room", "door", "ห้องว่าง"],
            ] as const
          ).map(([k, icon, label]) => (
            <button
              key={k}
              onClick={() => setMode(k)}
              className={`flex h-10 items-center gap-1.5 rounded-full px-4 text-sm font-semibold ${mode === k ? "bg-black text-white" : ""}`}
            >
              <Icon name={icon} size={18} />
              {label}
            </button>
          ))}
        </div>
      </Poster>
      {mode === "teacher" ? <TeacherFinder now={now} /> : <FreeRooms now={now} />}
    </div>
  );
}
