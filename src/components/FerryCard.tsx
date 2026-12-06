"use client";

import { useCallback, useEffect, useState } from "react";
import { getBackend, type AuthUser } from "@/lib/backend";
import { minutesAgoLabel } from "@/lib/dates";
import { FERRY_LABEL, isSchoolEmail, SCHOOL_DOMAIN, type FerryReport, type FerryStatus } from "@/lib/types";

const WINDOW_MIN = 30;
const STATUSES: FerryStatus[] = ["normal", "queue", "stopped", "flood"];

/** สถานะที่คนแจ้งมากที่สุดใน 30 นาที (เสมอกัน = เอาอันที่แจ้งล่าสุด) */
export function summarize(reports: FerryReport[], now = Date.now()) {
  const recent = reports.filter((r) => now - Date.parse(r.created_at) <= WINDOW_MIN * 60_000);
  if (recent.length === 0) return null;
  const counts = new Map<FerryStatus, number>();
  for (const r of recent) counts.set(r.status, (counts.get(r.status) ?? 0) + 1);
  const best = Math.max(...counts.values());
  const status = recent.find((r) => counts.get(r.status) === best)!.status;
  return { status, count: counts.get(status)!, total: recent.length, latest: recent[0] };
}

export default function FerryCard() {
  const [reports, setReports] = useState<FerryReport[]>([]);
  const [open, setOpen] = useState(false);
  const [user, setUser] = useState<AuthUser | null>(null);
  const [note, setNote] = useState("");
  const [msg, setMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [now, setNow] = useState(() => Date.now());

  const load = useCallback(async () => {
    try {
      const since = new Date(Date.now() - 2 * 3_600_000).toISOString();
      setReports(await getBackend().listFerry(since));
      setNow(Date.now());
    } catch (e) {
      setMsg((e as Error).message);
    }
  }, []);

  useEffect(() => {
    const backend = getBackend();
    const refreshUser = () => backend.getUser().then(setUser);
    // eslint-disable-next-line react-hooks/set-state-in-effect -- ดึงรายงานเรือครั้งแรก แล้วรีเฟรชทุก 1 นาที
    load();
    refreshUser();
    const t = setInterval(load, 60_000);
    const off = backend.onAuthChange(refreshUser);
    return () => {
      clearInterval(t);
      off();
    };
  }, [load]);

  const report = async (status: FerryStatus) => {
    setBusy(true);
    setMsg(null);
    try {
      await getBackend().addFerry(status, note);
      setNote("");
      setOpen(false);
      setMsg("ขอบคุณ! เพื่อนเห็นแล้ว");
      await load();
    } catch (e) {
      setMsg((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const s = summarize(reports, now);
  const label = s ? FERRY_LABEL[s.status] : null;
  const canReport = user && isSchoolEmail(user.email);

  return (
    <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
      <div className="flex items-start justify-between gap-3 p-4">
        <div>
          <p className="text-xs font-semibold text-slate-500">⛴️ เรือข้ามฟากตอนนี้</p>
          {s && label ? (
            <>
              <p className="mt-1 text-xl font-bold">
                {label.emoji} {label.text}
              </p>
              <p className="mt-0.5 text-xs text-slate-500">
                {s.count} จาก {s.total} คนแจ้งใน {WINDOW_MIN} นาที · ล่าสุด {minutesAgoLabel(s.latest.created_at, now)}
              </p>
              {s.latest.note && <p className="mt-1 text-sm text-slate-700">“{s.latest.note}”</p>}
            </>
          ) : (
            <p className="mt-1 text-sm text-slate-600">ยังไม่มีใครแจ้งใน {WINDOW_MIN} นาทีที่ผ่านมา</p>
          )}
        </div>
        <button
          onClick={() => setOpen((v) => !v)}
          className="shrink-0 rounded-xl bg-blue-900 px-3 py-2 text-sm font-semibold text-white"
        >
          {open ? "ปิด" : "แจ้งสถานะ"}
        </button>
      </div>

      {open && (
        <div className="border-t border-slate-100 bg-slate-50 p-4">
          {!user ? (
            <>
              <p className="text-sm">เข้าด้วยอีเมลโรงเรียนก่อน เพื่อกันคนนอกแจ้งมั่ว</p>
              <button
                onClick={() => getBackend().signIn().catch((e) => setMsg((e as Error).message))}
                className="mt-3 w-full rounded-xl bg-blue-900 py-3 font-semibold text-white"
              >
                เข้าด้วย @{SCHOOL_DOMAIN}
              </button>
            </>
          ) : !canReport ? (
            <>
              <p className="text-sm">บัญชี {user.email} ไม่ใช่อีเมลโรงเรียน</p>
              <button onClick={() => getBackend().signOut()} className="mt-3 w-full rounded-xl bg-slate-200 py-3 font-semibold">
                เปลี่ยนบัญชี
              </button>
            </>
          ) : (
            <>
              <p className="text-sm font-semibold">อยู่ที่ท่าเรือตอนนี้ เห็นอะไร?</p>
              <input
                value={note}
                onChange={(e) => setNote(e.target.value.slice(0, 120))}
                placeholder="เพิ่มรายละเอียด (ไม่ใส่ก็ได้) เช่น ฝั่งไหน"
                className="mt-2 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm"
              />
              <div className="mt-3 grid grid-cols-2 gap-2">
                {STATUSES.map((st) => (
                  <button
                    key={st}
                    disabled={busy}
                    onClick={() => report(st)}
                    className={`rounded-xl border px-3 py-3 text-sm font-semibold disabled:opacity-50 ${FERRY_LABEL[st].tone}`}
                  >
                    {FERRY_LABEL[st].emoji} {FERRY_LABEL[st].text}
                  </button>
                ))}
              </div>
              <p className="mt-2 text-[11px] text-slate-500">เพื่อนจะไม่เห็นว่าใครเป็นคนแจ้ง</p>
            </>
          )}
        </div>
      )}

      {msg && <p className="border-t border-slate-100 px-4 py-2 text-sm text-slate-700">{msg}</p>}
    </section>
  );
}
