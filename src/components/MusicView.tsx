"use client";

import { useSyncExternalStore } from "react";
import { lofi, STATIONS } from "@/lib/lofi";
import { Icon } from "./ink";
import WaterScene from "./WaterScene";

export function useLofi() {
  return useSyncExternalStore(lofi.subscribe, lofi.get, lofi.get);
}

/** หน้าฟังเพลง: lo-fi แต่งสดในเครื่อง ไม่มีโฆษณา ไม่ต้องล็อกอิน */
export default function MusicView() {
  const s = useLofi();
  const st = STATIONS.find((x) => x.id === s.station)!;

  return (
    <div className="flex flex-col gap-4">
      <WaterScene level={lofi.level} className="h-[64vh] min-h-[440px] rounded-[32px]">
        <div className="absolute inset-x-0 bottom-0 p-6 text-white">
          <p className="text-sm font-semibold text-white/70">{st.name}</p>
          <p className="mt-0.5 font-hand text-[2rem] leading-tight">{s.started ? s.track : "ลอยไปกับเพลง"}</p>
          <div className="mt-5 flex items-center gap-4">
            <button
              onClick={() => lofi.toggle()}
              aria-label={s.playing ? "หยุด" : "เล่น"}
              className="flex h-16 w-16 items-center justify-center rounded-full bg-white text-black"
            >
              <Icon name={s.playing ? "pause" : "play"} size={28} />
            </button>
            <button onClick={() => lofi.next()} aria-label="เพลงถัดไป" className="flex h-12 w-12 items-center justify-center rounded-full border-2 border-white/80">
              <Icon name="next" size={20} />
            </button>
          </div>
        </div>
      </WaterScene>

      <div className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4">
        {STATIONS.map((x) => (
          <button
            key={x.id}
            onClick={() => lofi.play(x.id)}
            className={`h-11 shrink-0 rounded-full px-4 text-sm font-semibold ${x.id === s.station ? "bg-black text-white" : "bg-mist"}`}
          >
            {x.name}
          </button>
        ))}
      </div>

      <p className="px-1 text-xs leading-relaxed text-black/50">
        เพลงแต่งสดในเครื่องคุณทุกครั้ง ไม่มีโฆษณา ไม่เก็บข้อมูล ไม่มีลิขสิทธิ์ของใคร · เปิดค้างไว้แล้วไปหน้าอื่นได้
      </p>
    </div>
  );
}
