"use client";

import { useState } from "react";
import { isValidClassroom } from "@/lib/types";

export default function ClassPicker({
  current,
  onPick,
  onCancel,
}: {
  current: string | null;
  onPick: (classroom: string) => Promise<void>;
  onCancel?: () => void;
}) {
  const [grade, setGrade] = useState<number | null>(current ? Number(current.split("/")[0]) : null);
  const [room, setRoom] = useState<number | null>(current ? Number(current.split("/")[1]) : null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const value = grade && room ? `${grade}/${room}` : "";

  const save = async () => {
    if (!isValidClassroom(value)) return;
    setSaving(true);
    setError(null);
    try {
      await onPick(value);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-5">
      <h2 className="text-xl font-bold">อยู่ห้องไหน?</h2>
      <p className="mt-1 text-sm text-slate-600">จะเห็นการบ้านและวันสอบของห้องนี้</p>

      <p className="mt-5 text-sm font-semibold">ชั้น</p>
      <div className="mt-2 grid grid-cols-6 gap-2">
        {[1, 2, 3, 4, 5, 6].map((g) => (
          <button
            key={g}
            onClick={() => setGrade(g)}
            className={`rounded-xl py-3 font-semibold ${grade === g ? "bg-blue-900 text-white" : "bg-slate-100"}`}
          >
            ม.{g}
          </button>
        ))}
      </div>

      <p className="mt-5 text-sm font-semibold">ห้อง</p>
      <div className="mt-2 grid grid-cols-5 gap-2">
        {Array.from({ length: 15 }, (_, i) => i + 1).map((r) => (
          <button
            key={r}
            onClick={() => setRoom(r)}
            className={`rounded-xl py-3 font-semibold ${room === r ? "bg-blue-900 text-white" : "bg-slate-100"}`}
          >
            {r}
          </button>
        ))}
      </div>

      {error && <p className="mt-4 rounded-xl bg-rose-50 p-3 text-sm text-rose-800">{error}</p>}

      <div className="mt-6 flex gap-2">
        {onCancel && (
          <button onClick={onCancel} className="flex-1 rounded-xl bg-slate-100 py-3 font-semibold">
            ยกเลิก
          </button>
        )}
        <button
          onClick={save}
          disabled={!value || saving}
          className="flex-[2] rounded-xl bg-blue-900 py-3 font-semibold text-white disabled:opacity-40"
        >
          {value ? `ไปห้อง ม.${value}` : "เลือกชั้นและห้อง"}
        </button>
      </div>
    </section>
  );
}
