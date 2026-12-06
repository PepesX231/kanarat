"use client";

import { useState } from "react";
import { classIds } from "@/lib/timetable";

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
    <section className="rounded-2xl border border-slate-200 bg-white p-5">
      <h2 className="text-xl font-bold">อยู่ห้องไหน?</h2>
      <p className="mt-1 text-sm text-slate-600">เลือกครั้งเดียว เว็บจะจำไว้ในเครื่องนี้ ไม่ต้องล็อกอิน</p>

      <p className="mt-5 text-sm font-semibold">ชั้น</p>
      <div className="mt-2 grid grid-cols-6 gap-2">
        {grades.map(({ grade: g }) => (
          <button
            key={g}
            onClick={() => setGrade(g)}
            className={`rounded-xl py-3 font-semibold ${grade === g ? "bg-blue-900 text-white" : "bg-slate-100"}`}
          >
            ม.{g}
          </button>
        ))}
      </div>

      {grade && (
        <>
          <p className="mt-5 text-sm font-semibold">ห้อง</p>
          <div className="mt-2 grid grid-cols-5 gap-2">
            {rooms.map((r) => (
              <button
                key={r}
                onClick={() => onPick(`${grade}/${r}`)}
                className={`rounded-xl py-3 font-semibold ${
                  current === `${grade}/${r}` ? "bg-blue-900 text-white" : "bg-slate-100 active:bg-blue-100"
                }`}
              >
                {r}
              </button>
            ))}
          </div>
        </>
      )}

      {onCancel && (
        <button onClick={onCancel} className="mt-6 w-full rounded-xl bg-slate-100 py-3 font-semibold">
          ยกเลิก
        </button>
      )}
    </section>
  );
}
