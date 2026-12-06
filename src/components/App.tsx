"use client";

import { useCallback, useEffect, useState } from "react";
import { getBackend, type AuthUser } from "@/lib/backend";
import { isSchoolEmail, SCHOOL_DOMAIN, type Profile } from "@/lib/types";
import ClassPicker from "./ClassPicker";
import FerryCard from "./FerryCard";
import TaskBoard from "./TaskBoard";

type Phase =
  | { kind: "loading" }
  | { kind: "signedOut" }
  | { kind: "wrongDomain"; email: string }
  | { kind: "ready"; user: AuthUser; profile: Profile };

export default function App() {
  const [phase, setPhase] = useState<Phase>({ kind: "loading" });
  const [error, setError] = useState<string | null>(null);
  const [demo, setDemo] = useState(false);
  const [changingClass, setChangingClass] = useState(false);

  const refresh = useCallback(async () => {
    const backend = getBackend();
    setDemo(backend.mode === "demo");
    try {
      const user = await backend.getUser();
      if (!user) return setPhase({ kind: "signedOut" });
      if (!isSchoolEmail(user.email)) return setPhase({ kind: "wrongDomain", email: user.email });
      const profile = await backend.getOrCreateProfile(user);
      setPhase({ kind: "ready", user, profile });
    } catch (e) {
      setError((e as Error).message);
      setPhase({ kind: "signedOut" });
    }
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- โหลดสถานะล็อกอินครั้งแรกจากเบราว์เซอร์
    refresh();
    return getBackend().onAuthChange(() => {
      refresh();
    });
  }, [refresh]);

  const signIn = async () => {
    setError(null);
    try {
      await getBackend().signIn();
    } catch (e) {
      setError((e as Error).message);
    }
  };

  const signOut = async () => {
    await getBackend().signOut();
    setChangingClass(false);
    refresh();
  };

  const chooseClass = async (classroom: string) => {
    if (phase.kind !== "ready") return;
    await getBackend().setClassroom(phase.user.id, classroom);
    setChangingClass(false);
    setPhase({ ...phase, profile: { ...phase.profile, classroom } });
  };

  return (
    <div className="mx-auto flex min-h-screen w-full max-w-md flex-col">
      {demo && (
        <div className="bg-amber-100 px-4 py-2 text-center text-xs text-amber-900">
          โหมดทดลอง: ข้อมูลเก็บในเครื่องนี้เครื่องเดียว ยังไม่แชร์กับเพื่อน
        </div>
      )}

      {phase.kind === "loading" && <p className="p-8 text-center text-slate-500">กำลังโหลด…</p>}

      {phase.kind === "signedOut" && <Login onSignIn={signIn} error={error} />}

      {phase.kind === "wrongDomain" && (
        <div className="m-4 rounded-2xl border border-rose-200 bg-white p-6 text-center">
          <p className="font-semibold">ใช้ได้เฉพาะอีเมลโรงเรียน</p>
          <p className="mt-2 text-sm text-slate-600">
            บัญชี {phase.email} ไม่ใช่ @{SCHOOL_DOMAIN}
          </p>
          <button onClick={signOut} className="mt-4 rounded-xl bg-blue-900 px-4 py-2 text-white">
            เปลี่ยนบัญชี
          </button>
        </div>
      )}

      {phase.kind === "ready" && (
        <>
          <header className="sticky top-0 z-10 flex items-center justify-between bg-blue-900 px-4 py-3 text-white">
            <div>
              <p className="text-lg font-bold leading-tight">ห้องเราส่งอะไร</p>
              <p className="text-xs text-blue-200">{phase.profile.display_name}</p>
            </div>
            <div className="flex items-center gap-2">
              {phase.profile.classroom && (
                <button
                  onClick={() => setChangingClass(true)}
                  className="rounded-full bg-white/15 px-3 py-1 text-sm font-semibold"
                  aria-label="เปลี่ยนห้อง"
                >
                  ม.{phase.profile.classroom} ▾
                </button>
              )}
              <button onClick={signOut} className="text-xs text-blue-200 underline">
                ออก
              </button>
            </div>
          </header>

          <main className="flex flex-col gap-4 p-4">
            {!phase.profile.classroom || changingClass ? (
              <ClassPicker
                current={phase.profile.classroom}
                onPick={chooseClass}
                onCancel={phase.profile.classroom ? () => setChangingClass(false) : undefined}
              />
            ) : (
              <>
                <FerryCard />
                <TaskBoard classroom={phase.profile.classroom} userId={phase.user.id} />
              </>
            )}
          </main>

          <footer className="mt-auto px-4 pb-6 text-center text-[11px] text-slate-400">
            โปรเจกต์ของนักเรียน ไม่ใช่เว็บทางการของโรงเรียน · ข้อมูลมาจากเพื่อน ๆ ช่วยกันใส่
          </footer>
        </>
      )}
    </div>
  );
}

function Login({ onSignIn, error }: { onSignIn: () => void; error: string | null }) {
  return (
    <div className="flex flex-1 flex-col justify-center gap-6 p-6">
      <div>
        <p className="text-sm font-semibold text-blue-800">สำหรับนักเรียนคณะราษฎร์ฯ</p>
        <h1 className="mt-1 text-3xl font-bold leading-tight">
          พรุ่งนี้ห้องเรา
          <br />
          ต้องส่งอะไร?
        </h1>
        <p className="mt-3 text-slate-600">
          เพื่อนในห้องช่วยกันใส่การบ้านกับวันสอบ ใครเห็นว่าถูกก็กดยืนยัน
          พร้อมดูว่าเรือข้ามฟากตอนนี้คิวยาวไหม
        </p>
      </div>
      <button
        onClick={onSignIn}
        className="flex items-center justify-center gap-3 rounded-2xl bg-blue-900 px-5 py-4 text-lg font-semibold text-white shadow-lg shadow-blue-900/20 active:scale-[0.99]"
      >
        <span className="flex h-7 w-7 items-center justify-center rounded-full bg-white text-base font-bold text-blue-900">
          G
        </span>
        เข้าด้วยอีเมลโรงเรียน
      </button>
      <p className="-mt-3 text-center text-xs text-slate-500">ใช้ได้เฉพาะ @{SCHOOL_DOMAIN}</p>
      {error && <p className="rounded-xl bg-rose-50 p-3 text-sm text-rose-800">{error}</p>}
    </div>
  );
}
