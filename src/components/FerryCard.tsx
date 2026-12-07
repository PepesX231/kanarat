"use client";

import { useCallback, useEffect, useState } from "react";
import { getBackend, type AuthUser } from "@/lib/backend";
import { minutesAgoLabel } from "@/lib/dates";
import { FERRY_LABEL, isSchoolEmail, SCHOOL_DOMAIN, type FerryReport, type FerryStatus } from "@/lib/types";

const WINDOW_MIN = 30;
const STATUSES: FerryStatus[] = ["normal", "queue", "stopped", "flood"];
export const FERRY_COLOR: Record<FerryStatus, string> = { normal: "#2FB36D", queue: "#F4B400", stopped: "#E5432F", flood: "#3B82F6" };
export const FERRY_SHORT: Record<FerryStatus, string> = { normal: "ปกติ", queue: "คิวยาว", stopped: "ไม่มา", flood: "น้ำขึ้น" };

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

export function useFerry() {
  const [reports, setReports] = useState<FerryReport[]>([]);
  const [now, setNow] = useState(() => Date.now());
  const [error, setError] = useState<string | null>(null);
  const load = useCallback(async () => {
    try {
      const since = new Date(Date.now() - 2 * 3_600_000).toISOString();
      setReports(await getBackend().listFerry(since));
      setNow(Date.now());
    } catch (e) {
      setError((e as Error).message);
    }
  }, []);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- ดึงรายงานเรือครั้งแรก แล้วรีเฟรชทุก 1 นาที
    load();
    const t = setInterval(load, 60_000);
    return () => clearInterval(t);
  }, [load]);
  return { summary: summarize(reports, now), now, load, error };
}

export default function FerryDetail({ ferry }: { ferry: ReturnType<typeof useFerry> }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [note, setNote] = useState("");
  const [msg, setMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const s = ferry.summary;

  useEffect(() => {
    const backend = getBackend();
    const refresh = () => backend.getUser().then(setUser);
    refresh();
    return backend.onAuthChange(refresh);
  }, []);

  const report = async (status: FerryStatus) => {
    setBusy(true);
    setMsg(null);
    try {
      await getBackend().addFerry(status, note);
      setNote("");
      setMsg("ส่งแล้ว เพื่อนเห็นทันที");
      await ferry.load();
    } catch (e) {
      setMsg((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div>
      {s ? (
        <>
          <p className="font-hand font-bold text-2xl leading-tight">{FERRY_LABEL[s.status].text}</p>
          <p className="text-sm text-black/60">
            {s.count}/{s.total} คนแจ้ง ล่าสุด {minutesAgoLabel(s.latest.created_at, ferry.now)}
          </p>
          {s.latest.note && <p className="mt-2 text-sm">“{s.latest.note}”</p>}
        </>
      ) : (
        <>
          <p className="font-hand font-bold text-2xl leading-tight">ยังไม่มีใครแจ้ง</p>
          <p className="text-sm text-black/60">ใน {WINDOW_MIN} นาทีที่ผ่านมา</p>
        </>
      )}

      <div className="mt-4">
        {!user ? (
          <button
            onClick={() => getBackend().signIn().catch((e) => setMsg((e as Error).message))}
            className="w-full rounded-full bg-black py-3 font-semibold text-white"
          >
            อยู่ท่าเรือ? แจ้งด้วย @{SCHOOL_DOMAIN}
          </button>
        ) : !isSchoolEmail(user.email) ? (
          <button onClick={() => getBackend().signOut()} className="w-full rounded-full bg-mist py-3 font-semibold">
            ใช้อีเมลโรงเรียนเท่านั้น แตะเพื่อเปลี่ยนบัญชี
          </button>
        ) : (
          <>
            <div className="grid grid-cols-2 gap-2">
              {STATUSES.map((st) => (
                <button
                  key={st}
                  disabled={busy}
                  onClick={() => report(st)}
                  className="flex items-center gap-2 rounded-2xl px-3 py-3 text-left text-sm font-semibold disabled:opacity-40"
                >
                  <i className="h-3 w-3 shrink-0 rounded-full" style={{ background: FERRY_COLOR[st] }} />
                  {FERRY_LABEL[st].text}
                </button>
              ))}
            </div>
            <input
              value={note}
              onChange={(e) => setNote(e.target.value.slice(0, 120))}
              placeholder="รายละเอียด (ไม่ใส่ก็ได้)"
              className="mt-2 w-full rounded-2xl bg-mist px-3 py-2.5 text-sm outline-none"
            />
            <p className="mt-1.5 text-[11px] text-black/45">ไม่มีใครเห็นว่าใครแจ้ง</p>
          </>
        )}
        {(msg || ferry.error) && <p className="mt-2 text-sm">{msg ?? ferry.error}</p>}
      </div>
    </div>
  );
}
