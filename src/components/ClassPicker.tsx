"use client";

import { useState } from "react";
import { classIds } from "@/lib/timetable";
import { C, Hero } from "./art";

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
      <Hero title="อยู่ห้องไหน" color={C.mustard} variant={1} />

      <div>
        <p className="mb-2 px-1 text-sm font-semibold text-black/55">ชั้น</p>
        <div className="grid grid-cols-6 gap-2">
          {grades.map(({ grade: g }) => (
            <button
              key={g}
              onClick={() => setGrade(g)}
              className={`h-12 rounded-full text-[15px] font-semibold ${grade === g ? "bg-[#1D1D1F] text-white" : "bg-white"}`}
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
                className={`h-12 rounded-full text-[15px] font-semibold ${current === `${grade}/${r}` ? "bg-[#1D1D1F] text-white" : "bg-white active:bg-coral"}`}
              >
                {r}
              </button>
            ))}
          </div>
        </div>
      )}

      {onCancel && (
        <button onClick={onCancel} className="h-12 rounded-full font-semibold">
          ยกเลิก
        </button>
      )}
    </div>
  );
}
