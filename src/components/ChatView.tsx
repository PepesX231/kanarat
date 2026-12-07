"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { getBackend, type AuthUser } from "@/lib/backend";
import { isSchoolEmail, SCHOOL_DOMAIN, type ChatMessage, type ChatRead, type ChatRoom } from "@/lib/types";
import { theme, type Profile } from "@/lib/profile";
import { Icon } from "./ink";
import { OPEN_INSTALL } from "./InstallApp";
import { disablePush, enablePush, PUSH_CHANGED, pushState, refreshPush, type PushState } from "@/lib/push";
import { Clay, type ClayName } from "./clay";
import { canRecord, ImageBubble, shrinkImage, useMediaUrls, VoiceBubble, VoiceRecorder } from "./ChatMedia";
import { Avatar, PROFILE_CHANGED, ProfileCard, ProfileEditor, Sheet, useProfiles } from "./Profile";

function timeLabel(iso: string) {
  return new Date(iso).toLocaleTimeString("th-TH", {
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "Asia/Bangkok",
  });
}

/** ห้องของโรงเรียน: หน้าตาเฉพาะ */
const SCHOOL_LOOK: Record<string, { art: ClayName; bg: string; fg: string; accent: string }> = {
  แชทรวม: { art: "bubble", bg: "#141414", fg: "#ffffff", accent: "#B5D45B" },
  ของหาย: { art: "key", bg: "#B5D45B", fg: "#141414", accent: "#141414" },
};
const lookOf = (r: ChatRoom) =>
  SCHOOL_LOOK[r.name] ?? {
    art: "bubble" as ClayName,
    bg: "#141414",
    fg: "#fff",
    accent: "#B5D45B",
  };

export function useMe() {
  const backend = getBackend();
  const [user, setUser] = useState<AuthUser | null | undefined>(undefined);
  const [me, setMe] = useState<Profile | null>(null);
  useEffect(() => {
    const refresh = async () => {
      const u = await backend.getUser();
      setUser(u);
      setMe(u && isSchoolEmail(u.email) ? await backend.getMyProfile().catch(() => null) : null);
    };
    refresh();
    window.addEventListener(PROFILE_CHANGED, refresh);
    const off = backend.onAuthChange(refresh);
    return () => {
      off();
      window.removeEventListener(PROFILE_CHANGED, refresh);
    };
  }, [backend]);
  return { user, me };
}

export default function ChatView({ myClass }: { myClass: string | null }) {
  const backend = getBackend();
  const { user, me } = useMe();
  const [rooms, setRooms] = useState<ChatRoom[]>([]);
  const [recent, setRecent] = useState<Record<string, ChatMessage[]>>({});
  // เปิดจากแจ้งเตือน: /?room=<id>
  const [roomId, setRoomId] = useState<string | null>(() => new URLSearchParams(location.search).get("room"));
  const [err, setErr] = useState<string | null>(null);
  const [sheet, setSheet] = useState<"create" | "join" | "edit" | null>(null);

  const allowed = !!user && isSchoolEmail(user.email);

  const loadRooms = useCallback(async () => {
    try {
      const rs = await backend.listRooms();
      setRooms(rs);
      // คนที่คุยล่าสุดในห้องโรงเรียน เอาไว้โชว์หน้าห้อง
      const school = rs.filter((r) => r.kind === "school");
      const lists = await Promise.all(school.map((r) => backend.listMessages(r.id).catch(() => [])));
      setRecent(Object.fromEntries(school.map((r, i) => [r.id, lists[i]])));
    } catch (e) {
      setErr((e as Error).message);
    }
  }, [backend]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- โหลดรายชื่อห้องหลังล็อกอิน
    if (allowed) loadRooms();
    if (allowed) refreshPush();
  }, [allowed, loadRooms]);

  useEffect(() => {
    if (location.search.includes("room=")) history.replaceState(null, "", "/");
    const onMsg = (e: MessageEvent) => {
      if (e.data?.type === "open-room" && e.data.room) setRoomId(e.data.room);
    };
    navigator.serviceWorker?.addEventListener("message", onMsg);
    return () => navigator.serviceWorker?.removeEventListener("message", onMsg);
  }, []);

  const recentIds = Object.values(recent).flatMap((l) => l.slice(-12).map((m) => m.user_id));
  const prof = useProfiles(recentIds);

  if (user === undefined) return <div className="h-64 animate-pulse rounded-[32px] bg-[#E2E9CF]" />;

  if (!user || !allowed)
    return (
      <div className="flex flex-col gap-4">
        <div className="relative h-[22rem] overflow-hidden rounded-[32px] bg-[#141414] p-6 text-white">
          <h1 className="font-hand text-[3.2rem] font-bold leading-none">แชท</h1>
          <p className="mt-2 text-sm text-white/55">@{SCHOOL_DOMAIN}</p>
          <div className="float absolute -bottom-6 -right-8 h-64 w-64 -rotate-6">
            <Clay name="bubble" className="h-full w-full" />
          </div>
          <div className="absolute bottom-6 left-6 flex gap-2">
            {(["star", "ghost", "crown"] as const).map((a, i) => (
              <span key={a} className="-ml-2 first:ml-0" style={{ zIndex: 3 - i }}>
                <Avatar
                  p={{
                    avatar: a,
                    photo: null,
                    theme: ["lime", "sky", "rose"][i],
                    frame: "ring",
                  }}
                  size={44}
                />
              </span>
            ))}
          </div>
        </div>
        {user && !allowed ? (
          <button onClick={() => backend.signOut()} className="press h-14 rounded-full bg-white font-semibold">
            ออกจาก {user.email}
          </button>
        ) : (
          <button
            onClick={() => backend.signIn().catch((e) => setErr((e as Error).message))}
            className="press flex h-14 items-center justify-center gap-2 rounded-full bg-[#B5D45B] text-[17px] font-bold text-[#141414]"
          >
            <GoogleG /> เข้าด้วย Google โรงเรียน
          </button>
        )}
        {err && <p className="text-center text-sm">{err}</p>}
      </div>
    );

  const room = rooms.find((r) => r.id === roomId);
  if (room)
    return (
      <RoomView
        room={room}
        user={user}
        onBack={() => {
          setRoomId(null);
          loadRooms();
        }}
        onLeft={() => {
          setRoomId(null);
          loadRooms();
        }}
      />
    );

  const school = rooms.filter((r) => r.kind === "school");
  const mine = rooms.filter((r) => r.kind !== "school");

  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center justify-between px-1">
        <h1 className="font-hand text-[2.6rem] font-bold leading-none">แชท</h1>
        <div className="flex items-center gap-2">
          <Bell />
          <button onClick={() => setSheet("edit")} aria-label="โปรไฟล์ของฉัน" className="press">
            <Avatar p={me} size={48} />
          </button>
        </div>
      </div>
      {backend.mode === "demo" && <span className="self-start rounded-full bg-[#B5D45B] px-3 py-1 text-xs font-bold">โหมดทดลอง</span>}

      {school.map((r, i) => {
        const L = lookOf(r);
        const list = recent[r.id] ?? [];
        const people = [
          ...new Set(
            list
              .slice()
              .reverse()
              .map((m) => m.user_id),
          ),
        ].slice(0, 4);
        const last = list[list.length - 1];
        return (
          <button
            key={r.id}
            onClick={() => setRoomId(r.id)}
            className={`press relative overflow-hidden rounded-[32px] p-5 text-left ${i === 0 ? "h-52" : "h-40"}`}
            style={{ background: L.bg, color: L.fg }}
          >
            <p className={`font-hand font-bold leading-none ${i === 0 ? "text-[2.6rem]" : "text-[2.1rem]"}`}>{r.name}</p>
            {last && (
              <p className="mt-2 flex items-center gap-1.5 text-xs font-semibold opacity-60">
                <span className="live-dot h-2 w-2 rounded-full" style={{ background: L.accent }} />
                {timeLabel(last.created_at)}
              </p>
            )}
            <div
              className={`float pointer-events-none absolute -right-6 ${i === 0 ? "-bottom-4 h-48 w-48" : "-bottom-6 h-40 w-40"} rotate-[-8deg]`}
            >
              <Clay name={L.art} className="h-full w-full" />
            </div>
            {people.length > 0 && (
              <div className="absolute bottom-5 left-5 flex">
                {people.map((id, j) => (
                  <span key={id} className="-ml-2.5 first:ml-0" style={{ zIndex: 9 - j }}>
                    <Avatar p={prof(id)} size={36} />
                  </span>
                ))}
              </div>
            )}
          </button>
        );
      })}

      <div className="grid grid-cols-2 gap-3">
        {mine.map((r) => (
          <button
            key={r.id}
            onClick={() => setRoomId(r.id)}
            className="press flex h-28 flex-col justify-between rounded-[28px] bg-white p-4 text-left"
          >
            <span className="flex h-9 w-9 items-center justify-center rounded-full bg-[#141414] text-[#B5D45B]">
              <Icon name={r.kind === "private" ? "lock" : "hash"} size={18} />
            </span>
            <span className="truncate text-[17px] font-bold">{r.name}</span>
          </button>
        ))}
        <button
          onClick={() => setSheet("create")}
          className="press flex h-28 flex-col items-center justify-center gap-1 rounded-[28px] border-2 border-dashed border-black/15"
        >
          <Icon name="plus" size={26} />
          <span className="text-sm font-semibold text-black/55">สร้างห้อง</span>
        </button>
        <button
          onClick={() => setSheet("join")}
          className="press flex h-28 flex-col items-center justify-center gap-1 rounded-[28px] border-2 border-dashed border-black/15"
        >
          <Icon name="lock" size={24} />
          <span className="text-sm font-semibold text-black/55">ใส่รหัส</span>
        </button>
      </div>
      {err && <p className="text-center text-sm">{err}</p>}

      {sheet === "create" && (
        <Sheet onClose={() => setSheet(null)}>
          <CreateRoom
            onDone={async (id) => {
              setSheet(null);
              await loadRooms();
              setRoomId(id);
            }}
          />
        </Sheet>
      )}
      {sheet === "join" && (
        <Sheet onClose={() => setSheet(null)}>
          <JoinByCode
            onJoined={async (id) => {
              setSheet(null);
              await loadRooms();
              setRoomId(id);
            }}
          />
        </Sheet>
      )}
      {sheet === "edit" && me && <ProfileEditor start={me} myPhoto={user.photo} myClass={myClass} onClose={() => setSheet(null)} />}
    </div>
  );
}

/** กระดิ่ง: เปิด/ปิดแจ้งเตือนเด้งบนเครื่องนี้ */
function Bell() {
  const [st, setSt] = useState<PushState | null>(null);
  const [busy, setBusy] = useState(false);
  const [help, setHelp] = useState<PushState | null>(null);
  useEffect(() => {
    const read = () =>
      pushState()
        .then(setSt)
        .catch(() => setSt("unsupported"));
    read();
    window.addEventListener(PUSH_CHANGED, read);
    return () => window.removeEventListener(PUSH_CHANGED, read);
  }, []);
  if (!st || st === "unsupported") return null;
  const on = st === "on";
  const tap = async () => {
    if (st === "needs-install" || st === "denied") return setHelp(st);
    setBusy(true);
    try {
      setSt(on ? await disablePush() : await enablePush());
    } catch (e) {
      console.error("push", e);
      setSt(await pushState().catch(() => "off" as const));
    } finally {
      setBusy(false);
    }
  };
  return (
    <>
      <button
        onClick={tap}
        disabled={busy}
        aria-label={on ? "ปิดแจ้งเตือน" : "เปิดแจ้งเตือน"}
        aria-pressed={on}
        className={`press relative flex h-12 w-12 items-center justify-center rounded-full ${on ? "bg-[#B5D45B]" : "bg-white"} text-[#141414] ${busy ? "opacity-50" : ""}`}
      >
        <Icon name="bell" size={24} />
        {!on && <span className="absolute h-[2px] w-7 rotate-45 rounded-full bg-[#141414]" />}
      </button>
      {help && (
        <Sheet onClose={() => setHelp(null)}>
          <div className="flex flex-col items-center gap-3 py-2 text-center">
            <div className="h-28 w-28">
              <Clay name={help === "needs-install" ? "trophy" : "key"} className="h-full w-full" />
            </div>
            <p className="text-2xl font-bold">{help === "needs-install" ? "ติดตั้งแอปก่อน" : "เปิดสิทธิ์แจ้งเตือน"}</p>
            <p className="text-sm text-black/55">
              {help === "needs-install" ? "iPhone เด้งแจ้งเตือนได้เมื่อเพิ่มลงหน้าจอโฮม" : "ตั้งค่า > การแจ้งเตือน > อนุญาตเว็บนี้"}
            </p>
            {help === "needs-install" && (
              <button
                onClick={() => {
                  setHelp(null);
                  window.dispatchEvent(new Event(OPEN_INSTALL));
                }}
                className="press mt-2 h-14 w-full rounded-full bg-[#141414] font-bold text-white"
              >
                ติดตั้ง
              </button>
            )}
          </div>
        </Sheet>
      )}
    </>
  );
}

export function GoogleG() {
  return (
    <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden>
      <path fill="#141414" d="M21.6 12.2c0-.7-.1-1.4-.2-2H12v3.8h5.4a4.6 4.6 0 0 1-2 3v2.5h3.2c1.9-1.7 3-4.3 3-7.3Z" />
      <path
        fill="#141414"
        d="M12 22c2.7 0 5-.9 6.6-2.4l-3.2-2.5c-.9.6-2 1-3.4 1-2.6 0-4.8-1.8-5.6-4.1H3.1v2.6A10 10 0 0 0 12 22Z"
        opacity=".75"
      />
      <path fill="#141414" d="M6.4 14c-.2-.6-.3-1.3-.3-2s.1-1.4.3-2V7.4H3.1a10 10 0 0 0 0 9.2L6.4 14Z" opacity=".55" />
      <path fill="#141414" d="M12 6c1.5 0 2.8.5 3.8 1.5l2.9-2.9A10 10 0 0 0 3.1 7.4L6.4 10C7.2 7.7 9.4 6 12 6Z" opacity=".9" />
    </svg>
  );
}

function CreateRoom({ onDone }: { onDone: (id: string) => void }) {
  const [name, setName] = useState("");
  const [priv, setPriv] = useState(true);
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  return (
    <form
      onSubmit={async (e) => {
        e.preventDefault();
        setBusy(true);
        setErr(null);
        try {
          onDone(await getBackend().createRoom(name, "", priv));
        } catch (x) {
          setErr((x as Error).message);
        } finally {
          setBusy(false);
        }
      }}
      className="flex flex-col gap-3"
    >
      <input
        value={name}
        onChange={(e) => setName(e.target.value)}
        maxLength={40}
        required
        minLength={2}
        autoFocus
        placeholder="ชื่อห้อง"
        className="h-14 rounded-full bg-white px-5 text-[17px] font-semibold outline-none"
      />
      <div className="grid grid-cols-2 gap-2">
        {(
          [
            [true, "lock", "ส่วนตัว"],
            [false, "hash", "เปิด"],
          ] as const
        ).map(([p, icon, title]) => (
          <button
            key={title}
            type="button"
            onClick={() => setPriv(p)}
            className={`press flex h-14 items-center justify-center gap-2 rounded-full font-semibold ${priv === p ? "bg-[#141414] text-[#B5D45B]" : "bg-white"}`}
          >
            <Icon name={icon} size={18} /> {title}
          </button>
        ))}
      </div>
      {err && <p className="text-center text-sm">{err}</p>}
      <button disabled={busy} className="press h-14 rounded-full bg-[#B5D45B] text-[17px] font-bold disabled:opacity-40">
        สร้าง
      </button>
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
        } catch (x) {
          setErr((x as Error).message);
        }
      }}
      className="flex flex-col gap-3"
    >
      <input
        value={code}
        onChange={(e) => setCode(e.target.value.toUpperCase().replace(/[^0-9A-Z]/g, ""))}
        maxLength={6}
        autoFocus
        placeholder="รหัส 6 ตัว"
        className="h-16 rounded-full bg-white text-center font-hand text-3xl font-bold tracking-[.4em] uppercase outline-none placeholder:text-lg placeholder:tracking-normal placeholder:font-normal"
      />
      {err && <p className="text-center text-sm">{err}</p>}
      <button
        disabled={code.length !== 6}
        className="press h-14 rounded-full bg-[#141414] text-[17px] font-bold text-[#B5D45B] disabled:opacity-30"
      >
        เข้า
      </button>
    </form>
  );
}

function RoomView({ room, user, onBack, onLeft }: { room: ChatRoom; user: AuthUser; onBack: () => void; onLeft: () => void }) {
  const backend = getBackend();
  const [msgs, setMsgs] = useState<ChatMessage[]>([]);
  const [text, setText] = useState("");
  const [err, setErr] = useState<string | null>(null);
  const [menu, setMenu] = useState<number | null>(null);
  const [card, setCard] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [recording, setRecording] = useState(false);
  const [sending, setSending] = useState(false);
  const [reads, setReads] = useState<Record<string, number>>({});
  const bottom = useRef<HTMLDivElement>(null);
  const picker = useRef<HTMLInputElement>(null);
  const marked = useRef(0);
  const media = useMediaUrls(msgs.map((m) => m.media ?? ""));
  const prof = useProfiles([...msgs.map((m) => m.user_id), ...Object.keys(reads)]);
  const L = room.kind === "school" ? lookOf(room) : null;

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
    let alive = true;
    const put = (r: ChatRead) =>
      setReads((cur) => ({
        ...cur,
        [r.user_id]: Math.max(cur[r.user_id] ?? 0, Number(r.last_id)),
      }));
    backend
      .listReads(room.id)
      .then((rs) => alive && rs.forEach(put))
      .catch(() => {});
    const off = backend.subscribeReads(room.id, put);
    return () => {
      alive = false;
      off();
    };
  }, [backend, room.id]);

  // เราอ่านถึงข้อความล่าสุดแล้ว (เฉพาะตอนจอเปิดอยู่)
  const lastId = msgs[msgs.length - 1]?.id ?? 0;
  useEffect(() => {
    const mark = () => {
      if (document.visibilityState !== "visible" || !lastId || lastId <= marked.current || backend.mode !== "live") return;
      marked.current = lastId;
      backend.markRead(room.id, lastId).catch(() => {});
    };
    mark();
    document.addEventListener("visibilitychange", mark);
    return () => document.removeEventListener("visibilitychange", mark);
  }, [backend, room.id, lastId]);

  useEffect(() => {
    bottom.current?.scrollIntoView({ block: "end" });
  }, [msgs.length]);

  const refresh = async () => {
    if (backend.mode === "live") setMsgs(await backend.listMessages(room.id));
  };

  const sendImage = async (file: File | undefined) => {
    if (!file) return;
    setErr(null);
    setSending(true);
    try {
      const { blob, ext } = await shrinkImage(file);
      await backend.sendMedia(room.id, "image", blob, ext);
      await refresh();
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setSending(false);
      if (picker.current) picker.current.value = "";
    }
  };

  const sendVoice = async (blob: Blob, ext: string, duration: number, wave: string) => {
    setRecording(false);
    setSending(true);
    try {
      await backend.sendMedia(room.id, "voice", blob, ext, { duration, wave });
      await refresh();
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setSending(false);
    }
  };

  // "อ่านแล้ว" ใต้ข้อความล่าสุดของเรา
  const myLast = [...msgs].reverse().find((m) => m.user_id === user.id);
  const seenBy = myLast
    ? Object.entries(reads)
        .filter(([uid, id]) => uid !== user.id && id >= myLast.id)
        .map(([uid]) => uid)
    : [];

  const send = async () => {
    const body = text.trim();
    if (!body) return;
    setErr(null);
    try {
      await backend.sendMessage(room.id, body);
      setText("");
      await refresh();
    } catch (e) {
      setErr((e as Error).message);
    }
  };

  return (
    <section className="flex h-[calc(100dvh-11rem-var(--dock)-var(--bar)-env(safe-area-inset-bottom))] min-h-[18rem] flex-col">
      <div className="flex items-center gap-2 pb-2">
        <button
          onClick={onBack}
          className="press flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-white"
          aria-label="กลับ"
        >
          <Icon name="back" size={20} />
        </button>
        <span
          className="flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-full"
          style={{
            background: L?.bg ?? "#141414",
            color: L?.accent ?? "#B5D45B",
          }}
        >
          {L ? <Clay name={L.art} className="h-9 w-9" /> : <Icon name={room.kind === "private" ? "lock" : "hash"} size={18} />}
        </span>
        <p className="min-w-0 flex-1 truncate font-hand text-xl font-bold">{room.name}</p>
        {room.kind === "private" && room.invite_code && (
          <button
            onClick={() => {
              navigator.clipboard?.writeText(room.invite_code!).then(() => {
                setCopied(true);
                setTimeout(() => setCopied(false), 1500);
              });
            }}
            className="press h-9 rounded-full bg-[#141414] px-3 text-sm font-bold tracking-widest text-[#B5D45B]"
            aria-label="คัดลอกรหัสเชิญ"
          >
            {copied ? "✓" : room.invite_code}
          </button>
        )}
        {room.kind === "private" && (
          <button
            onClick={async () => {
              await backend.leaveRoom(room.id);
              onLeft();
            }}
            className="press flex h-9 w-9 items-center justify-center rounded-full bg-white"
            aria-label="ออกจากห้อง"
          >
            <Icon name="door" size={18} />
          </button>
        )}
      </div>

      <div className="flex-1 overflow-y-auto py-2">
        {msgs.length === 0 && (
          <div className="mt-8 flex flex-col items-center">
            <Clay name={L?.art ?? "bubble"} className="h-28 w-28 opacity-80" />
            <p className="mt-1 font-hand text-xl font-bold text-black/35">ยังเงียบอยู่</p>
          </div>
        )}
        {msgs.map((m, i) => {
          const mine = m.user_id === user.id;
          const first = msgs[i - 1]?.user_id !== m.user_id;
          const p = prof(m.user_id);
          const t = theme(p?.theme);
          return (
            <div key={m.id} className={`flex gap-2 ${mine ? "justify-end" : ""} ${first ? "mt-3" : "mt-1"}`}>
              {!mine && (
                <button onClick={() => setCard(m.user_id)} className="w-9 shrink-0 self-end" aria-label={`โปรไฟล์ ${m.author_name}`}>
                  {first && <Avatar p={p} size={36} />}
                </button>
              )}
              <div className={`flex max-w-[78%] flex-col ${mine ? "items-end" : "items-start"}`}>
                {!mine && first && (
                  <button onClick={() => setCard(m.user_id)} className="mb-0.5 px-2 text-xs font-bold" style={{ color: t.accent }}>
                    {p?.name || m.author_name}
                  </button>
                )}
                {m.kind === "image" ? (
                  <div
                    onContextMenu={(e) => {
                      e.preventDefault();
                      setMenu(m.id);
                    }}
                  >
                    <ImageBubble url={media(m.media)} mine={mine} />
                  </div>
                ) : m.kind === "voice" ? (
                  <VoiceBubble url={media(m.media)} duration={m.duration ?? 1} wave={m.wave ?? ""} mine={mine} />
                ) : (
                  <button
                    onClick={() => setMenu(menu === m.id ? null : m.id)}
                    className={`whitespace-pre-wrap break-words rounded-[22px] px-4 py-2 text-left text-[15px] ${
                      mine ? "rounded-br-md bg-[#141414] text-white" : "rounded-bl-md bg-white"
                    }`}
                  >
                    {m.body}
                    <span className={`ml-2 text-[10px] ${mine ? "text-white/45" : "text-black/35"}`}>{timeLabel(m.created_at)}</span>
                  </button>
                )}
                {m.kind && m.kind !== "text" && (
                  <button onClick={() => setMenu(menu === m.id ? null : m.id)} className="px-2 pt-0.5 text-[10px] text-black/35">
                    {timeLabel(m.created_at)}
                  </button>
                )}
                {m.id === myLast?.id && seenBy.length > 0 && (
                  <span className="mt-1 flex items-center gap-1 pr-1 text-[11px] font-semibold text-black/45">
                    <span className="flex">
                      {seenBy.slice(0, 3).map((uid, j) => (
                        <span key={uid} className="-ml-1.5 first:ml-0" style={{ zIndex: 3 - j }}>
                          <Avatar p={prof(uid)} size={16} />
                        </span>
                      ))}
                    </span>
                    อ่านแล้ว{seenBy.length > 1 ? ` ${seenBy.length}` : ""}
                  </span>
                )}
                {menu === m.id && (
                  <div className="mt-1 flex gap-2 text-xs">
                    {mine ? (
                      <button
                        onClick={async () => {
                          await backend.deleteMessage(m.id);
                          setMsgs((c) => c.filter((x) => x.id !== m.id));
                          setMenu(null);
                        }}
                        className="flex items-center gap-1 rounded-full bg-white px-3 py-1.5"
                      >
                        <Icon name="trash" size={14} /> ลบ
                      </button>
                    ) : (
                      <button
                        onClick={async () => {
                          await backend.reportMessage(m.id);
                          setMenu(null);
                          setErr("รายงานแล้ว");
                        }}
                        className="flex items-center gap-1 rounded-full bg-white px-3 py-1.5"
                      >
                        <Icon name="report" size={14} /> รายงาน
                      </button>
                    )}
                  </div>
                )}
              </div>
            </div>
          );
        })}
        <div ref={bottom} />
      </div>

      {err && <p className="px-3 pb-1 text-center text-xs">{err}</p>}
      <input ref={picker} type="file" accept="image/*" className="hidden" onChange={(e) => sendImage(e.target.files?.[0])} />
      {recording ? (
        <VoiceRecorder onSend={sendVoice} onCancel={() => setRecording(false)} onError={setErr} />
      ) : (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            send();
          }}
          className="flex h-14 items-center gap-2 rounded-full bg-white pl-5 pr-1.5 shadow-[0_6px_20px_rgba(20,20,20,.08)]"
        >
          <input
            value={text}
            onChange={(e) => setText(e.target.value)}
            maxLength={500}
            placeholder="พิมพ์…"
            className="min-w-0 flex-1 bg-transparent text-[16px] outline-none"
          />
          {text.trim() ? (
            <button aria-label="ส่ง" className="press flex h-11 w-11 items-center justify-center rounded-full bg-[#B5D45B] text-[#141414]">
              <Icon name="send" size={18} />
            </button>
          ) : sending ? (
            <span className="flex h-11 w-11 items-center justify-center">
              <span className="h-5 w-5 animate-spin rounded-full border-2 border-black/15 border-t-[#141414]" />
            </span>
          ) : (
            <>
              <button
                type="button"
                onClick={() => picker.current?.click()}
                aria-label="ส่งรูป"
                className="press flex h-11 w-11 items-center justify-center rounded-full text-[#141414]"
              >
                <Icon name="image" size={24} />
              </button>
              {canRecord() && (
                <button
                  type="button"
                  onClick={() => {
                    setErr(null);
                    setRecording(true);
                  }}
                  aria-label="อัดเสียง"
                  className="press flex h-11 w-11 items-center justify-center rounded-full bg-[#141414] text-[#B5D45B]"
                >
                  <Icon name="mic" size={22} />
                </button>
              )}
            </>
          )}
        </form>
      )}

      {card && (
        <Sheet onClose={() => setCard(null)}>
          <ProfileCard p={prof(card)} fallbackName={msgs.find((m) => m.user_id === card)?.author_name} />
        </Sheet>
      )}
    </section>
  );
}
