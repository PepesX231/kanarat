"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { getBackend, type AuthUser } from "@/lib/backend";
import { isSchoolEmail, SCHOOL_DOMAIN, type ChatMessage, type ChatRoom } from "@/lib/types";
import { Doodle, Icon, Poster, type IconName } from "./ink";

const KIND_TITLE: Record<ChatRoom["kind"], string> = {
  school: "โรงเรียน",
  public: "ห้องเปิด",
  private: "ห้องส่วนตัว",
};

function timeLabel(iso: string) {
  return new Date(iso).toLocaleTimeString("th-TH", { hour: "2-digit", minute: "2-digit", timeZone: "Asia/Bangkok" });
}

function Rule({ icon, children }: { icon: IconName; children: string }) {
  return (
    <li className="flex items-center gap-3 py-2">
      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-mist">
        <Icon name={icon} size={20} />
      </span>
      <span className="text-[15px]">{children}</span>
    </li>
  );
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

  if (user === undefined) return <p className="p-8 text-center text-black/50">กำลังโหลด…</p>;

  if (!user || !allowed)
    return (
      <div className="flex flex-col gap-5">
        <Poster character={<Doodle hair="short" />}>
          <h1 className="font-hand text-[2.6rem] leading-[1.05]">แชทคณะราษฎร์</h1>
          <p className="mt-2 text-sm font-semibold">คุยทั้งโรงเรียน หรือเปิดห้องของตัวเอง</p>
        </Poster>
        <ul className="px-1">
          <Rule icon="lock">{`เฉพาะ @${SCHOOL_DOMAIN}`}</Rule>
          <Rule icon="person">ชื่อจริงจากบัญชีโรงเรียน</Rule>
          <Rule icon="report">โดนรายงาน 3 ครั้ง ซ่อนเอง</Rule>
        </ul>
        {user && !allowed ? (
          <button onClick={() => backend.signOut()} className="h-14 rounded-full border-2 border-black font-semibold">
            {user.email} ไม่ใช่อีเมลโรงเรียน · ออก
          </button>
        ) : (
          <button
            onClick={() => backend.signIn().catch((e) => setErr((e as Error).message))}
            className="h-14 rounded-full bg-black text-[17px] font-semibold text-white"
          >
            เข้าด้วย Google โรงเรียน
          </button>
        )}
        {err && <p className="text-sm">{err}</p>}
      </div>
    );

  const room = rooms.find((r) => r.id === roomId);
  if (room)
    return (
      <RoomView
        room={room}
        me={user}
        onBack={() => setRoomId(null)}
        onLeft={() => {
          setRoomId(null);
          loadRooms();
        }}
      />
    );

  return (
    <div className="flex flex-col gap-5">
      <div className="flex items-center justify-between px-1">
        <div>
          <h1 className="font-hand text-[2.2rem] leading-none">แชท</h1>
          <p className="mt-1 text-xs text-black/50">
            {user.name}
            {backend.mode === "demo" && " · โหมดทดลอง"}
          </p>
        </div>
        <button onClick={() => setCreating(true)} aria-label="สร้างห้อง" className="flex h-12 w-12 items-center justify-center rounded-full bg-black text-white">
          <Icon name="plus" size={22} />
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
          <div key={kind}>
            <p className="mb-1 px-1 text-xs font-semibold text-black/50">{KIND_TITLE[kind]}</p>
            {list.map((r) => (
              <button key={r.id} onClick={() => setRoomId(r.id)} className="flex w-full items-center gap-3 border-b border-black/10 px-1 py-3 text-left">
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-mist">
                  <Icon name={kind === "private" ? "lock" : "hash"} size={20} />
                </span>
                <span className="min-w-0">
                  <span className="block truncate font-semibold">{r.name}</span>
                  {r.topic && <span className="block truncate text-xs text-black/50">{r.topic}</span>}
                </span>
              </button>
            ))}
            {kind === "private" && (
              <JoinByCode
                onJoined={async (id) => {
                  await loadRooms();
                  setRoomId(id);
                }}
              />
            )}
          </div>
        );
      })}
      {err && <p className="text-sm">{err}</p>}
      <p className="px-2 text-center text-xs leading-relaxed text-black/45">โดนแกล้งหรือคุกคาม แคปจอแล้วบอกครู หรือโทร 1387 (ฟรี 24 ชม.)</p>
    </div>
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
      className="flex flex-col gap-2.5 rounded-[28px] border-2 border-black p-4"
    >
      <input value={name} onChange={(e) => setName(e.target.value)} maxLength={40} required minLength={2} placeholder="ชื่อห้อง" className="h-12 rounded-full bg-mist px-4 outline-none" />
      <input value={topic} onChange={(e) => setTopic(e.target.value)} maxLength={80} placeholder="หัวข้อ (ไม่ใส่ก็ได้)" className="h-12 rounded-full bg-mist px-4 outline-none" />
      <div className="grid grid-cols-2 gap-2 text-sm">
        {(
          [
            [false, "hash", "เปิด", "ทุกคนเข้าได้"],
            [true, "lock", "ส่วนตัว", "ใช้รหัสเชิญ"],
          ] as const
        ).map(([p, icon, title, sub]) => (
          <button key={title} type="button" onClick={() => setPriv(p)} className={`flex items-center gap-2 rounded-2xl p-3 text-left ${priv === p ? "bg-black text-white" : "bg-mist"}`}>
            <Icon name={icon} size={20} />
            <span>
              <b className="block">{title}</b>
              <span className="text-xs opacity-70">{sub}</span>
            </span>
          </button>
        ))}
      </div>
      {err && <p className="text-sm">{err}</p>}
      <div className="flex gap-2">
        <button type="button" onClick={onClose} className="h-12 flex-1 rounded-full border-2 border-black font-semibold">
          ยกเลิก
        </button>
        <button disabled={busy} className="h-12 flex-1 rounded-full bg-black font-semibold text-white disabled:opacity-40">
          สร้าง
        </button>
      </div>
      <p className="text-center text-xs text-black/45">วันละ 3 ห้อง</p>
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
      className="mt-2"
    >
      <div className="flex h-12 items-center gap-2 rounded-full bg-mist pl-4 pr-1">
        <Icon name="lock" size={18} />
        <input
          value={code}
          onChange={(e) => setCode(e.target.value.toUpperCase())}
          maxLength={6}
          placeholder="รหัสเชิญ 6 ตัว"
          className="min-w-0 flex-1 bg-transparent font-semibold tracking-widest uppercase outline-none placeholder:font-normal placeholder:tracking-normal"
        />
        <button className="h-10 rounded-full bg-black px-4 text-sm font-semibold text-white">เข้า</button>
      </div>
      {err && <p className="mt-1 px-2 text-sm">{err}</p>}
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
    backend
      .listMessages(room.id)
      .then((m) => alive && setMsgs(m))
      .catch((e) => setErr((e as Error).message));
    const off = backend.subscribeRoom(room.id, (m) => setMsgs((cur) => (cur.some((x) => x.id === m.id) ? cur : [...cur, m])));
    // สำรองเผื่อเรียลไทม์หลุด: ดึงใหม่ทุก 20 วินาทีตอนเปิดหน้านี้อยู่
    const t = setInterval(() => {
      if (document.visibilityState === "visible")
        backend
          .listMessages(room.id)
          .then((m) => alive && setMsgs(m))
          .catch(() => {});
    }, 20_000);
    return () => {
      alive = false;
      off();
      clearInterval(t);
    };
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
    <section className="flex h-[calc(100dvh-8.5rem)] flex-col">
      <div className="flex items-center gap-2 pb-3">
        <button onClick={onBack} className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-mist" aria-label="กลับ">
          <Icon name="back" size={20} />
        </button>
        <div className="min-w-0 flex-1">
          <p className="flex items-center gap-1 truncate font-semibold">
            <Icon name={room.kind === "private" ? "lock" : "hash"} size={16} />
            {room.name}
          </p>
          <p className="truncate text-xs text-black/50">
            {room.kind === "private" && room.invite_code ? (
              <>
                รหัสเชิญ <b className="tracking-widest">{room.invite_code}</b>
              </>
            ) : (
              room.topic
            )}
          </p>
        </div>
        {room.kind === "private" && (
          <button
            onClick={async () => {
              await backend.leaveRoom(room.id);
              onLeft();
            }}
            className="text-xs text-black/50 underline"
          >
            ออกจากห้อง
          </button>
        )}
      </div>

      <div className="flex-1 overflow-y-auto py-2">
        {msgs.length === 0 && <p className="mt-10 text-center font-hand text-xl text-black/40">ยังเงียบอยู่ เริ่มเลย</p>}
        {msgs.map((m, i) => {
          const mine = m.user_id === me.id;
          const showName = !mine && msgs[i - 1]?.user_id !== m.user_id;
          return (
            <div key={m.id} className={`mb-1.5 flex flex-col ${mine ? "items-end" : "items-start"}`}>
              {showName && <span className="mb-0.5 px-2 text-xs font-semibold text-black/50">{m.author_name}</span>}
              <button
                onClick={() => setMenu(menu === m.id ? null : m.id)}
                className={`max-w-[80%] whitespace-pre-wrap break-words rounded-[22px] px-4 py-2 text-left text-[15px] ${mine ? "bg-black text-white" : "bg-mist"}`}
              >
                {m.body}
                <span className={`ml-2 text-[10px] ${mine ? "text-white/55" : "text-black/40"}`}>{timeLabel(m.created_at)}</span>
              </button>
              {menu === m.id && (
                <div className="mt-1 flex gap-2 text-xs">
                  {mine ? (
                    <button
                      onClick={async () => {
                        await backend.deleteMessage(m.id);
                        setMsgs((c) => c.filter((x) => x.id !== m.id));
                        setMenu(null);
                      }}
                      className="flex items-center gap-1 rounded-full bg-mist px-3 py-1.5"
                    >
                      <Icon name="trash" size={14} /> ลบ
                    </button>
                  ) : (
                    <button
                      onClick={async () => {
                        await backend.reportMessage(m.id);
                        setMenu(null);
                        setErr("รายงานแล้ว ครบ 3 คนจะถูกซ่อน");
                      }}
                      className="flex items-center gap-1 rounded-full bg-mist px-3 py-1.5"
                    >
                      <Icon name="report" size={14} /> รายงาน
                    </button>
                  )}
                </div>
              )}
            </div>
          );
        })}
        <div ref={bottom} />
      </div>

      {err && <p className="px-3 pb-1 text-xs">{err}</p>}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          send();
        }}
        className="flex h-14 items-center gap-2 rounded-full bg-mist pl-5 pr-1.5"
      >
        <input
          value={text}
          onChange={(e) => setText(e.target.value)}
          maxLength={500}
          placeholder={`ส่งใน ${room.name}`}
          className="min-w-0 flex-1 bg-transparent text-[15px] outline-none"
        />
        <button aria-label="ส่ง" className="flex h-11 w-11 items-center justify-center rounded-full bg-black text-white disabled:opacity-30" disabled={!text.trim()}>
          <Icon name="send" size={18} />
        </button>
      </form>
    </section>
  );
}
