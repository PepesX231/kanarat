"use client";

import { useCallback, useEffect, useState } from "react";
import { getBackend } from "@/lib/backend";
import { addDays, daysBetween, relativeDueLabel, shortThaiDate, todayBangkok } from "@/lib/dates";
import { TASK_KIND_LABEL, type NewTask, type Task, type TaskKind } from "@/lib/types";

const SUBJECTS = [
  "คณิตศาสตร์", "วิทยาศาสตร์", "ฟิสิกส์", "เคมี", "ชีววิทยา", "ภาษาไทย", "ภาษาอังกฤษ",
  "สังคมศึกษา", "ประวัติศาสตร์", "สุขศึกษา/พละ", "ศิลปะ", "ดนตรี", "การงานอาชีพ",
  "คอมพิวเตอร์", "ภาษาจีน", "ภาษาญี่ปุ่น", "แนะแนว",
];

const KIND_STYLE: Record<TaskKind, string> = {
  homework: "bg-blue-100 text-blue-900",
  exam: "bg-rose-100 text-rose-900",
  event: "bg-violet-100 text-violet-900",
};

type Group = { key: string; title: string; tasks: Task[] };

export function groupTasks(tasks: Task[], today: string): Group[] {
  const groups: Group[] = [
    { key: "late", title: "เลยกำหนด (ยังไม่ได้ติ๊กว่าทำแล้ว)", tasks: [] },
    { key: "today", title: "วันนี้", tasks: [] },
    { key: "tomorrow", title: "พรุ่งนี้", tasks: [] },
    { key: "week", title: "ภายใน 7 วัน", tasks: [] },
    { key: "later", title: "หลังจากนั้น", tasks: [] },
  ];
  for (const t of tasks) {
    const d = daysBetween(today, t.due_date);
    if (d < 0) {
      if (!t.done_by_me) groups[0].tasks.push(t);
    } else if (d === 0) groups[1].tasks.push(t);
    else if (d === 1) groups[2].tasks.push(t);
    else if (d <= 7) groups[3].tasks.push(t);
    else groups[4].tasks.push(t);
  }
  // งานที่ทำแล้วไปอยู่ท้ายกลุ่ม
  for (const g of groups) g.tasks.sort((a, b) => Number(a.done_by_me) - Number(b.done_by_me));
  return groups.filter((g) => g.tasks.length > 0);
}

export default function TaskBoard({ classroom, userId }: { classroom: string; userId: string }) {
  const [tasks, setTasks] = useState<Task[] | null>(null);
  const [adding, setAdding] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const today = todayBangkok();

  const load = useCallback(async () => {
    try {
      setTasks(await getBackend().listTasks(classroom, addDays(todayBangkok(), -7)));
    } catch (e) {
      setError((e as Error).message);
    }
  }, [classroom]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- ดึงงานของห้องเมื่อเปิดหรือเปลี่ยนห้อง
    load();
  }, [load]);

  const act = async (fn: () => Promise<void>) => {
    setError(null);
    try {
      await fn();
      await load();
    } catch (e) {
      setError((e as Error).message);
    }
  };

  const groups = tasks ? groupTasks(tasks, today) : [];
  const pending = tasks?.filter((t) => !t.done_by_me && daysBetween(today, t.due_date) >= 0 && daysBetween(today, t.due_date) <= 1).length ?? 0;

  return (
    <section className="flex flex-col gap-3">
      <div className="flex items-end justify-between">
        <div>
          <h2 className="text-xl font-bold">งานของ ม.{classroom}</h2>
          {tasks && (
            <p className="text-sm text-slate-600">
              {pending > 0 ? `วันนี้–พรุ่งนี้ ยังค้าง ${pending} อย่าง` : "วันนี้–พรุ่งนี้ ไม่มีอะไรค้าง 🎉"}
            </p>
          )}
        </div>
        {!adding && (
          <button
            onClick={() => setAdding(true)}
            className="rounded-xl bg-blue-900 px-4 py-2 font-semibold text-white"
          >
            + เพิ่มงาน
          </button>
        )}
      </div>

      {adding && (
        <AddTaskForm
          onCancel={() => setAdding(false)}
          onSave={async (t) => {
            await getBackend().addTask(classroom, t);
            setAdding(false);
            await load();
          }}
        />
      )}

      {error && <p className="rounded-xl bg-rose-50 p-3 text-sm text-rose-800">{error}</p>}

      {tasks === null && <p className="py-6 text-center text-slate-500">กำลังโหลดงาน…</p>}

      {tasks && groups.length === 0 && (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-6 text-center">
          <p className="font-semibold">ยังไม่มีใครใส่งานของห้องนี้</p>
          <p className="mt-1 text-sm text-slate-600">ครูสั่งอะไรวันนี้ กด “+ เพิ่มงาน” ให้เพื่อนเห็นได้เลย</p>
        </div>
      )}

      {groups.map((g) => (
        <div key={g.key}>
          <h3 className={`mb-2 text-sm font-bold ${g.key === "late" ? "text-rose-700" : "text-slate-500"}`}>
            {g.title}
          </h3>
          <ul className="flex flex-col gap-2">
            {g.tasks.map((t) => (
              <TaskItem
                key={t.id}
                task={t}
                today={today}
                mine={t.created_by === userId}
                onConfirm={() => act(() => getBackend().setConfirm(t.id, !t.confirmed_by_me))}
                onDone={() => act(() => getBackend().setDone(t.id, !t.done_by_me))}
                onDelete={() => {
                  if (confirm(`ลบ "${t.title}" ?`)) act(() => getBackend().deleteTask(t.id));
                }}
              />
            ))}
          </ul>
        </div>
      ))}
    </section>
  );
}

function TaskItem({
  task: t,
  today,
  mine,
  onConfirm,
  onDone,
  onDelete,
}: {
  task: Task;
  today: string;
  mine: boolean;
  onConfirm: () => void;
  onDone: () => void;
  onDelete: () => void;
}) {
  return (
    <li className={`rounded-2xl border border-slate-200 bg-white p-4 ${t.done_by_me ? "opacity-55" : ""}`}>
      <div className="flex gap-3">
        <button
          onClick={onDone}
          aria-label={t.done_by_me ? "ยกเลิกทำแล้ว" : "ติ๊กว่าทำแล้ว"}
          className={`mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border-2 text-sm font-bold ${
            t.done_by_me ? "border-emerald-600 bg-emerald-600 text-white" : "border-slate-300"
          }`}
        >
          {t.done_by_me ? "✓" : ""}
        </button>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-1.5 text-xs">
            <span className={`rounded-md px-1.5 py-0.5 font-semibold ${KIND_STYLE[t.kind]}`}>
              {TASK_KIND_LABEL[t.kind]}
            </span>
            <span className="font-semibold text-slate-700">{t.subject}</span>
            <span className="text-slate-400">·</span>
            <span className="text-slate-600">
              {shortThaiDate(t.due_date)} ({relativeDueLabel(t.due_date, today)})
            </span>
          </div>
          <p className={`mt-1 font-semibold ${t.done_by_me ? "line-through" : ""}`}>{t.title}</p>
          {t.details && <p className="mt-1 whitespace-pre-line text-sm text-slate-600">{t.details}</p>}
          <div className="mt-2 flex items-center gap-2 text-xs text-slate-500">
            <span>ใส่โดย {mine ? "คุณ" : t.created_by_name ?? "เพื่อน"}</span>
            <span className="ml-auto" />
            {mine && (
              <button onClick={onDelete} className="text-rose-600 underline">
                ลบ
              </button>
            )}
            <button
              onClick={onConfirm}
              className={`rounded-full border px-2.5 py-1 font-semibold ${
                t.confirmed_by_me ? "border-emerald-600 bg-emerald-50 text-emerald-800" : "border-slate-300 text-slate-600"
              }`}
            >
              👍 ถูกต้อง {t.confirm_count > 0 ? t.confirm_count : ""}
            </button>
          </div>
        </div>
      </div>
    </li>
  );
}

function AddTaskForm({ onSave, onCancel }: { onSave: (t: NewTask) => Promise<void>; onCancel: () => void }) {
  const [form, setForm] = useState<NewTask>({
    kind: "homework",
    subject: "",
    title: "",
    details: "",
    due_date: addDays(todayBangkok(), 1),
  });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const set = <K extends keyof NewTask>(k: K, v: NewTask[K]) => setForm((f) => ({ ...f, [k]: v }));
  const valid = form.subject.trim() && form.title.trim() && form.due_date;

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!valid) return;
    setSaving(true);
    setError(null);
    try {
      await onSave(form);
    } catch (err) {
      setError((err as Error).message);
      setSaving(false);
    }
  };

  return (
    <form onSubmit={submit} className="rounded-2xl border-2 border-blue-900 bg-white p-4">
      <div className="grid grid-cols-3 gap-2">
        {(Object.keys(TASK_KIND_LABEL) as TaskKind[]).map((k) => (
          <button
            type="button"
            key={k}
            onClick={() => set("kind", k)}
            className={`rounded-xl py-2 text-sm font-semibold ${form.kind === k ? "bg-blue-900 text-white" : "bg-slate-100"}`}
          >
            {TASK_KIND_LABEL[k]}
          </button>
        ))}
      </div>

      <label className="mt-4 block text-sm font-semibold">
        วิชา
        <input
          list="subjects"
          value={form.subject}
          onChange={(e) => set("subject", e.target.value.slice(0, 60))}
          placeholder="เช่น คณิตศาสตร์"
          className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 font-normal"
        />
        <datalist id="subjects">
          {SUBJECTS.map((s) => (
            <option key={s} value={s} />
          ))}
        </datalist>
      </label>

      <label className="mt-3 block text-sm font-semibold">
        {form.kind === "exam" ? "สอบเรื่องอะไร" : "ต้องทำอะไร"}
        <input
          value={form.title}
          onChange={(e) => set("title", e.target.value.slice(0, 140))}
          placeholder={form.kind === "exam" ? "เช่น สอบย่อยบทที่ 4" : "เช่น แบบฝึกหัด 3.2 ข้อ 1-15"}
          className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 font-normal"
        />
      </label>

      <label className="mt-3 block text-sm font-semibold">
        {form.kind === "exam" ? "วันสอบ" : "วันส่ง"}
        <input
          type="date"
          value={form.due_date}
          min={addDays(todayBangkok(), -1)}
          onChange={(e) => set("due_date", e.target.value)}
          className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 font-normal"
        />
      </label>

      <label className="mt-3 block text-sm font-semibold">
        รายละเอียด <span className="font-normal text-slate-500">(ไม่ใส่ก็ได้)</span>
        <textarea
          value={form.details}
          onChange={(e) => set("details", e.target.value.slice(0, 600))}
          rows={2}
          placeholder="เช่น ส่งในกระดาษ A4 เขียนชื่อ เลขที่"
          className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 font-normal"
        />
      </label>

      {error && <p className="mt-3 rounded-xl bg-rose-50 p-3 text-sm text-rose-800">{error}</p>}

      <div className="mt-4 flex gap-2">
        <button type="button" onClick={onCancel} className="flex-1 rounded-xl bg-slate-100 py-3 font-semibold">
          ยกเลิก
        </button>
        <button
          type="submit"
          disabled={!valid || saving}
          className="flex-[2] rounded-xl bg-blue-900 py-3 font-semibold text-white disabled:opacity-40"
        >
          {saving ? "กำลังบันทึก…" : "บอกเพื่อนในห้อง"}
        </button>
      </div>
    </form>
  );
}
