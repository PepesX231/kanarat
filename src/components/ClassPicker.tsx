"use client";

import { useState } from "react";
import { classIds } from "@/lib/timetable";
import { Doodle, Poster } from "./ink";

export default function ClassPicker({
  current,
  onPick,
  onCancel,
}: {
  current: string | null;
  onPick: (classroom: string) => void;
  onCancel?: () => void;
}) {
  const grades = classIds();
  const [grade, setGrade] = useState<number | null>(current ? Number(current.split("/")[0]) : null);
  const rooms = grades.find((g) => g.grade === grade)?.rooms ?? [];

  return (
    <div className="flex flex-col gap-6">
      <Poster character={<Doodle hair="spiky" mouth="o" />}>
        <h1 className="font-hand text-[2.6rem] leading-[1.05]">อยู่ห้องไหน?</h1>
        <p className="mt-2 text-sm font-semibold">เลือกครั้งเดียว เครื่องนี้จำไว้ให้</p>
      </Poster>

      <div>
        <p className="mb-2 px-1 text-sm font-semibold text-black/55">ชั้น</p>
        <div className="grid grid-cols-6 gap-2">
          {grades.map(({ grade: g }) => (
            <button
              key={g}
              onClick={() => setGrade(g)}
              className={`h-12 rounded-full text-[15px] font-semibold ${grade === g ? "bg-black text-white" : "bg-mist"}`}
            >
              ม.{g}
            </button>
          ))}
        </div>
      </div>

      {grade && (
        <div>
          <p className="mb-2 px-1 text-sm font-semibold text-black/55">ห้อง</p>
          <div className="grid grid-cols-5 gap-2">
            {rooms.map((r) => (
              <button
                key={r}
                onClick={() => onPick(`${grade}/${r}`)}
                className={`h-12 rounded-full text-[15px] font-semibold ${current === `${grade}/${r}` ? "bg-black text-white" : "bg-mist active:bg-coral"}`}
              >
                {r}
              </button>
            ))}
          </div>
        </div>
      )}

      {onCancel && (
        <button onClick={onCancel} className="h-12 rounded-full border-2 border-black font-semibold">
          ยกเลิก
        </button>
      )}
    </div>
  );
}
