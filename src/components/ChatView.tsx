"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { getBackend, type AuthUser } from "@/lib/backend";
import { isSchoolEmail, SCHOOL_DOMAIN, type ChatMessage, type ChatRoom } from "@/lib/types";

const KIND_TITLE: Record<ChatRoom["kind"], string> = {
  school: "ห้องของโรงเรียน",
  public: "ห้องที่เพื่อน ๆ สร้าง (ทุกคนเข้าได้)",
  private: "ห้องส่วนตัวของฉัน (เข้าด้วยรหัสเชิญ)",
};

function timeLabel(iso: string) {
  return new Date(iso).toLocaleTimeString("th-TH", { hour: "2-digit", minute: "2-digit", timeZone: "Asia/Bangkok" });
}

export default function ChatView() {
  const backend = getBackend();
  const [user, setUser] = useState<AuthUser | null | undefined>(undefined);
  const [rooms, setRooms] = useState<ChatRoom[]>([]);
  const [roomId, setRoomId] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);

  useEffect(() => {
    const refresh = () => backend.getUser().then(setUser);
    refresh();
    return backend.onAuthChange(refresh);
  }, [backend]);

  const loadRooms = useCallback(async () => {
    try {
      setRooms(await backend.listRooms());
    } catch (e) {
      setErr((e as Error).message);
    }
  }, [backend]);

  const allowed = !!user && isSchoolEmail(user.email);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- โหลดรายชื่อห้องหลังล็อกอิน
    if (allowed) loadRooms();
  }, [allowed, loadRooms]);

  if (user === undefined) return <p className="p-8 text-center text-slate-500">กำลังโหลด…</p>;

  if (!user || !allowed)
    return (
      <section className="rounded-2xl bg-white p-5 shadow-sm">
        <h2 className="text-lg font-bold">💬 แชทคณะราษฎร์</h2>
        <p className="mt-1 text-sm text-slate-600">
          คุยรวมทั้งโรงเรียน หรือสร้างห้องของตัวเองแบบ Discord (ห้องเปิดให้ทุกคน หรือห้องส่วนตัวที่เข้าด้วยรหัสเชิญ)
        </p>
        <ul className="mt-3 list-disc pl-5 text-xs leading-relaxed text-slate-500">
          <li>เข้าได้เฉพาะอีเมล @{SCHOOL_DOMAIN} เท่านั้น คนนอกเข้าไม่ได้</li>
          <li>ชื่อที่แสดงคือชื่อจากบัญชีโรงเรียน ปลอมเป็นคนอื่นไม่ได้</li>
          <li>ข้อความที่ถูกรายงาน 3 คนจะถูกซ่อนอัตโนมัติ</li>
        </ul>
        {user && !allowed ? (
          <div className="mt-4 rounded-xl bg-rose-50 p-3 text-sm text-rose-800">
            บัญชี {user.email} ไม่ใช่อีเมลโรงเรียน
            <button onClick={() => backend.signOut()} className="ml-2 font-semibold underline">ออกจากระบบ</button>
          </div>
        ) : (
          <button
            onClick={() => backend.signIn().catch((e) => setErr((e as Error).message))}
            className="mt-4 w-full rounded-xl bg-blue-900 py-3 font-semibold text-white"
          >
            เข้าด้วย Google (อีเมลโรงเรียน)
          </button>
        )}
        {err && <p className="mt-2 text-sm text-rose-700">{err}</p>}
      </section>
    );

  const room = rooms.find((r) => r.id === roomId);
  if (room) return <RoomView room={room} me={user} onBack={() => setRoomId(null)} onLeft={() => { setRoomId(null); loadRooms(); }} />;

  return (
    <section className="flex flex-col gap-3">
      <div className="flex items-center justify-between rounded-2xl bg-white p-4 shadow-sm">
        <div>
          <h2 className="text-lg font-bold">💬 แชท</h2>
          <p className="text-xs text-slate-500">
            {user.name}
            {backend.mode === "demo" && " · โหมดทดลอง (ข้อความอยู่ในเครื่องนี้)"}
          </p>
        </div>
        <button onClick={() => setCreating(true)} className="rounded-xl bg-blue-900 px-3 py-2 text-sm font-semibold text-white">
          + สร้างห้อง
        </button>
      </div>

      {creating && (
        <CreateRoom
          onClose={() => setCreating(false)}
          onDone={async (id) => {
            setCreating(false);
            await loadRooms();
            setRoomId(id);
          }}
        />
      )}

      {(["school", "public", "private"] as const).map((kind) => {
        const list = rooms.filter((r) => r.kind === kind);
        if (list.length === 0 && kind !== "private") return null;
        return (
          <div key={kind} className="rounded-2xl bg-white p-2 shadow-sm">
            <p className="px-2 pt-1 text-xs font-semibold text-slate-500">{KIND_TITLE[kind]}</p>
            {list.length === 0 && <p className="px-2 py-2 text-sm text-slate-400">ยังไม่มี · สร้างห้องหรือใส่รหัสเชิญจากเพื่อน</p>}
            {list.map((r) => (
              <button key={r.id} onClick={() => setRoomId(r.id)} className="flex w-full items-center gap-3 rounded-xl px-2 py-2.5 text-left hover:bg-slate-50">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-blue-100 text-lg font-bold text-blue-900">
                  {kind === "private" ? "🔒" : "#"}
                </span>
                <span className="min-w-0">
                  <span className="block truncate font-semibold">{r.name}</span>
                  {r.topic && <span className="block truncate text-xs text-slate-500">{r.topic}</span>}
                </span>
              </button>
            ))}
            {kind === "private" && <JoinByCode onJoined={async (id) => { await loadRooms(); setRoomId(id); }} />}
          </div>
        );
      })}
      {err && <p className="text-sm text-rose-700">{err}</p>}
      <p className="px-2 text-center text-[11px] leading-relaxed text-slate-400">
        ถ้าโดนกลั่นแกล้งหรือคุกคาม แคปหน้าจอแล้วแจ้งครูที่ปรึกษา หรือโทรสายด่วนเด็ก 1387 (ฟรี 24 ชม.)
      </p>
    </section>
  );
}

function CreateRoom({ onClose, onDone }: { onClose: () => void; onDone: (id: string) => void }) {
  const [name, setName] = useState("");
  const [topic, setTopic] = useState("");
  const [priv, setPriv] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  return (
    <form
      onSubmit={async (e) => {
        e.preventDefault();
        setBusy(true);
        setErr(null);
        try {
          onDone(await getBackend().createRoom(name, topic, priv));
        } catch (x) {
          setErr((x as Error).message);
        } finally {
          setBusy(false);
        }
      }}
      className="flex flex-col gap-2 rounded-2xl bg-white p-4 shadow-sm"
    >
      <p className="font-bold">สร้างห้องใหม่</p>
      <input value={name} onChange={(e) => setName(e.target.value)} maxLength={40} required minLength={2} placeholder="ชื่อห้อง เช่น ม.4/1, ชมรมดนตรี, ติวฟิสิกส์" className="rounded-xl border border-slate-200 px-3 py-2" />
      <input value={topic} onChange={(e) => setTopic(e.target.value)} maxLength={80} placeholder="คุยเรื่องอะไร (ไม่ใส่ก็ได้)" className="rounded-xl border border-slate-200 px-3 py-2" />
      <div className="grid grid-cols-2 gap-2 text-sm">
        <button type="button" onClick={() => setPriv(false)} className={`rounded-xl border p-2 text-left ${!priv ? "border-blue-700 bg-blue-50" : "border-slate-200"}`}>
          <b># เปิด</b>
          <span className="block text-xs text-slate-500">ทุกคนในโรงเรียนเห็นและเข้าได้</span>
        </button>
        <button type="button" onClick={() => setPriv(true)} className={`rounded-xl border p-2 text-left ${priv ? "border-blue-700 bg-blue-50" : "border-slate-200"}`}>
          <b>🔒 ส่วนตัว</b>
          <span className="block text-xs text-slate-500">เข้าได้เฉพาะคนที่มีรหัสเชิญ</span>
        </button>
      </div>
      {err && <p className="text-sm text-rose-700">{err}</p>}
      <div className="flex gap-2">
        <button type="button" onClick={onClose} className="flex-1 rounded-xl bg-slate-100 py-2 font-semibold">ยกเลิก</button>
        <button disabled={busy} className="flex-1 rounded-xl bg-blue-900 py-2 font-semibold text-white disabled:opacity-50">สร้าง</button>
      </div>
      <p className="text-[11px] text-slate-400">สร้างได้วันละ 3 ห้อง</p>
    </form>
  );
}

function JoinByCode({ onJoined }: { onJoined: (id: string) => void }) {
  const [code, setCode] = useState("");
  const [err, setErr] = useState<string | null>(null);
  return (
    <form
      onSubmit={async (e) => {
        e.preventDefault();
        setErr(null);
        try {
          onJoined(await getBackend().joinRoom(code));
          setCode("");
        } catch (x) {
          setErr((x as Error).message);
        }
      }}
      className="mt-1 flex gap-2 px-2 pb-2"
    >
      <input value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} maxLength={6} placeholder="รหัสเชิญ 6 ตัว" className="min-w-0 flex-1 rounded-xl border border-slate-200 px-3 py-2 font-mono uppercase" />
      <button className="rounded-xl bg-slate-800 px-3 text-sm font-semibold text-white">เข้าห้อง</button>
      {err && <p className="text-sm text-rose-700">{err}</p>}
    </form>
  );
}

function RoomView({ room, me, onBack, onLeft }: { room: ChatRoom; me: AuthUser; onBack: () => void; onLeft: () => void }) {
  const backend = getBackend();
  const [msgs, setMsgs] = useState<ChatMessage[]>([]);
  const [text, setText] = useState("");
  const [err, setErr] = useState<string | null>(null);
  const [menu, setMenu] = useState<number | null>(null);
  const bottom = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let alive = true;
    backend.listMessages(room.id).then((m) => alive && setMsgs(m)).catch((e) => setErr((e as Error).message));
    const off = backend.subscribeRoom(room.id, (m) => setMsgs((cur) => (cur.some((x) => x.id === m.id) ? cur : [...cur, m])));
    // สำรองเผื่อเรียลไทม์หลุด: ดึงใหม่ทุก 20 วินาทีตอนเปิดหน้านี้อยู่
    const t = setInterval(() => {
      if (document.visibilityState === "visible") backend.listMessages(room.id).then((m) => alive && setMsgs(m)).catch(() => {});
    }, 20_000);
    return () => { alive = false; off(); clearInterval(t); };
  }, [backend, room.id]);

  useEffect(() => {
    bottom.current?.scrollIntoView({ block: "end" });
  }, [msgs.length]);

  const send = async () => {
    const body = text.trim();
    if (!body) return;
    setErr(null);
    try {
      await backend.sendMessage(room.id, body);
      setText("");
      if (backend.mode === "live") setMsgs(await backend.listMessages(room.id));
    } catch (e) {
      setErr((e as Error).message);
    }
  };

  return (
    <section className="flex h-[calc(100vh-9.5rem)] flex-col overflow-hidden rounded-2xl bg-white shadow-sm">
      <div className="flex items-center gap-2 border-b border-slate-100 p-3">
        <button onClick={onBack} className="rounded-lg px-2 py-1 text-lg" aria-label="กลับ">←</button>
        <div className="min-w-0 flex-1">
          <p className="truncate font-bold">{room.kind === "private" ? "🔒 " : "# "}{room.name}</p>
          <p className="truncate text-xs text-slate-500">
            {room.kind === "private" && room.invite_code ? <>รหัสเชิญ <b className="font-mono">{room.invite_code}</b> · ส่งให้เพื่อนเพื่อชวนเข้าห้อง</> : room.topic}
          </p>
        </div>
        {room.kind === "private" && (
          <button onClick={async () => { await backend.leaveRoom(room.id); onLeft(); }} className="text-xs text-slate-500 underline">ออกจากห้อง</button>
        )}
      </div>

      <div className="flex-1 overflow-y-auto p-3">
        {msgs.length === 0 && <p className="mt-8 text-center text-sm text-slate-400">ยังไม่มีข้อความ เริ่มคุยเลย</p>}
        {msgs.map((m, i) => {
          const mine = m.user_id === me.id;
          const showName = !mine && msgs[i - 1]?.user_id !== m.user_id;
          return (
            <div key={m.id} className={`mb-1.5 flex flex-col ${mine ? "items-end" : "items-start"}`}>
              {showName && <span className="mb-0.5 px-1 text-[11px] font-semibold text-slate-500">{m.author_name}</span>}
              <button
                onClick={() => setMenu(menu === m.id ? null : m.id)}
                className={`max-w-[80%] whitespace-pre-wrap break-words rounded-2xl px-3 py-2 text-left text-sm ${mine ? "bg-blue-900 text-white" : "bg-slate-100 text-slate-900"}`}
              >
                {m.body}
                <span className={`ml-2 text-[10px] ${mine ? "text-blue-200" : "text-slate-400"}`}>{timeLabel(m.created_at)}</span>
              </button>
              {menu === m.id && (
                <div className="mt-1 flex gap-2 text-xs">
                  {mine ? (
                    <button onClick={async () => { await backend.deleteMessage(m.id); setMsgs((c) => c.filter((x) => x.id !== m.id)); setMenu(null); }} className="rounded-lg bg-slate-100 px-2 py-1">🗑 ลบ</button>
                  ) : (
                    <button onClick={async () => { await backend.reportMessage(m.id); setMenu(null); setErr("รายงานแล้ว ถ้ามีคนรายงานครบ 3 คน ข้อความจะถูกซ่อน"); }} className="rounded-lg bg-rose-50 px-2 py-1 text-rose-700">🚩 รายงาน</button>
                  )}
                </div>
              )}
            </div>
          );
        })}
        <div ref={bottom} />
      </div>

      {err && <p className="px-3 text-xs text-rose-700">{err}</p>}
      <form onSubmit={(e) => { e.preventDefault(); send(); }} className="flex gap-2 border-t border-slate-100 p-2">
        <input
          value={text}
          onChange={(e) => setText(e.target.value)}
          maxLength={500}
          placeholder={`ส่งข้อความใน ${room.name}`}
          className="min-w-0 flex-1 rounded-xl bg-slate-100 px-3 py-2 outline-none focus:ring-2 focus:ring-blue-300"
        />
        <button className="rounded-xl bg-blue-900 px-4 font-semibold text-white disabled:opacity-40" disabled={!text.trim()}>ส่ง</button>
      </form>
    </section>
  );
}
