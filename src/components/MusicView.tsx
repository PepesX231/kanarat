"use client";
/* eslint-disable @next/next/no-img-element -- ปกอัลบั้มมาจาก archive.org โดยตรง */

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { CATEGORIES, fmtTime, type Track } from "@/lib/music";
import { player } from "@/lib/player";
import { Icon } from "./ink";
import WaterScene from "./WaterScene";

export function usePlayer() {
  return useSyncExternalStore(player.subscribe, player.get, player.get);
}

// ชื่อสั้นสำหรับเมนูเอียงแบบหน้าเมนูเกม
const MENU: Record<string, string> = {
  lofi: "LO-FI",
  jazz: "JAZZ",
  electronic: "ELECTRO",
  hiphop: "HIP-HOP",
  rock: "ROCK",
  pop: "POP",
  acoustic: "ACOUSTIC",
  ambient: "AMBIENT",
  classical: "PIANO",
};

const cache = new Map<string, Track[]>();

function licenseName(url: string) {
  const m = url.match(/licenses\/([a-z-]+)\/([\d.]+)/i);
  if (m) return `CC ${m[1].toUpperCase()} ${m[2]}`;
  if (/publicdomain/i.test(url)) return "สาธารณสมบัติ";
  return "Creative Commons";
}

/** หน้าเพลง: เพลงจริงของศิลปินอิสระ (Creative Commons) ฟังฟรี ไม่มีโฆษณา แบ่งตามแนว */
export default function MusicView() {
  const s = usePlayer();
  const [cat, setCat] = useState(s.category ?? "lofi");
  const [tracks, setTracks] = useState<Track[] | null>(cache.get(cat) ?? null);
  const [failed, setFailed] = useState(false);
  const [shown, setShown] = useState(30);
  const bar = useRef<HTMLDivElement>(null);
  const clock = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const hit = cache.get(cat);
    if (hit) {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- ใช้รายการที่โหลดไว้แล้ว
      setTracks(hit);
      return;
    }

    setTracks(null);
    setFailed(false);
    let alive = true;
    fetch(`/api/music?c=${cat}`)
      .then((r) => (r.ok ? r.json() : Promise.reject(r.status)))
      .then((d: { tracks: Track[] }) => {
        cache.set(cat, d.tracks);
        if (alive) setTracks(d.tracks);
      })
      .catch(() => alive && setFailed(true));
    return () => {
      alive = false;
    };
  }, [cat]);

  // แถบเวลาเพลง: อัปเดตทุกเฟรมโดยไม่ render ใหม่
  useEffect(() => {
    let raf = 0;
    const tick = () => {
      const { now, total } = player.time();
      if (bar.current)
        bar.current.style.transform = `scaleX(${total ? now / total : 0})`;
      if (clock.current)
        clock.current.textContent = total
          ? `${fmtTime(now) || "0:00"} / ${fmtTime(total)}`
          : "";
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, []);

  const category = CATEGORIES.find((c) => c.id === cat)!;
  const current = s.queue[s.index] ?? null;
  const playingCat = CATEGORIES.find((c) => c.id === s.category) ?? category;

  const play = (i: number) => tracks && player.playList(tracks, i, cat);

  return (
    <div className="flex flex-col gap-5">
      {/* ฉากใต้น้ำ + เมนูแนวเพลงเอียง ๆ ฝั่งขวา */}
      <WaterScene
        level={player.level}
        side
        className="h-[460px] rounded-[32px] border-[3px] border-black shadow-[5px_5px_0_#000]"
      >
        <nav
          aria-label="แนวเพลง"
          className="absolute bottom-[calc(1.5rem+var(--dock))] right-3 flex -rotate-[8deg] flex-col items-end"
        >
          {CATEGORIES.map((c, i) => {
            const on = c.id === cat;
            return (
              <button
                key={c.id}
                onClick={() => {
                  setCat(c.id);
                  setShown(30);
                }}
                aria-pressed={on}
                style={{ marginRight: i * 7 }}
                className={`group relative -my-0.5 origin-right -skew-x-12 px-2 text-right font-black italic leading-[1.05] tracking-tight transition-transform ${
                  on
                    ? "scale-110 text-[34px]"
                    : "text-[26px] text-[#7fd3ff] hover:text-white"
                }`}
              >
                {on && (
                  <span
                    className="absolute inset-y-1 -left-1 -right-2 -z-0 bg-white"
                    aria-hidden
                  />
                )}
                <span
                  className={`relative ${on ? "text-deep" : ""}`}
                  style={on ? undefined : { textShadow: "3px 3px 0 #04124d" }}
                >
                  {MENU[c.id]}
                </span>
              </button>
            );
          })}
        </nav>
      </WaterScene>

      {/* กำลังเล่น */}
      <section
        className="relative overflow-hidden rounded-[28px] border-[3px] border-black p-4 shadow-[5px_5px_0_#000]"
        style={{
          background: current ? playingCat.color : "#fff",
          color: current ? playingCat.ink : "#000",
        }}
      >
        {current ? (
          <>
            <div className="flex items-center gap-4">
              <img
                src={current.cover}
                alt=""
                className="h-24 w-24 shrink-0 -rotate-3 rounded-2xl border-[3px] border-black bg-white object-cover shadow-[3px_3px_0_#000]"
              />
              <div className="min-w-0">
                <p className="text-xs font-bold uppercase tracking-wide opacity-70">
                  {s.loading ? "กำลังโหลด…" : s.playing ? "กำลังเล่น" : "หยุดไว้"}
                </p>
                <p className="line-clamp-2 text-lg font-bold leading-snug">
                  {current.title}
                </p>
                <p className="truncate text-sm opacity-80">{current.artist}</p>
              </div>
            </div>
            <button
              className="mt-4 block h-3 w-full overflow-hidden rounded-full border-2 border-black bg-white"
              aria-label="เลื่อนไปช่วงอื่นของเพลง"
              onClick={(e) => {
                const r = e.currentTarget.getBoundingClientRect();
                player.seek((e.clientX - r.left) / r.width);
              }}
            >
              <div
                ref={bar}
                className="h-full origin-left bg-black"
                style={{ transform: "scaleX(0)" }}
              />
            </button>
            <div className="mt-1 flex justify-between text-xs font-semibold opacity-80">
              <span ref={clock} />
              <a
                href={current.license}
                target="_blank"
                rel="noreferrer"
                className="underline"
              >
                {licenseName(current.license)}
              </a>
            </div>
            <div className="mt-3 flex items-center justify-center gap-4">
              <button
                onClick={() => player.toggleShuffle()}
                aria-pressed={s.shuffle}
                className={`flex h-11 items-center rounded-full border-2 border-black px-3 text-xs font-bold ${s.shuffle ? "bg-black text-white" : "bg-white text-black"}`}
              >
                สุ่ม
              </button>
              <button
                onClick={() => player.prev()}
                aria-label="เพลงก่อนหน้า"
                className="flex h-12 w-12 rotate-180 items-center justify-center rounded-full border-2 border-black bg-white text-black"
              >
                <Icon name="next" size={20} />
              </button>
              <button
                onClick={() => player.toggle()}
                aria-label={s.playing ? "หยุด" : "เล่น"}
                className="flex h-16 w-16 items-center justify-center rounded-full border-[3px] border-black bg-black text-white shadow-[3px_3px_0_#fff]"
              >
                <Icon name={s.playing ? "pause" : "play"} size={28} />
              </button>
              <button
                onClick={() => player.next()}
                aria-label="เพลงถัดไป"
                className="flex h-12 w-12 items-center justify-center rounded-full border-2 border-black bg-white text-black"
              >
                <Icon name="next" size={20} />
              </button>
              <a
                href={current.page}
                target="_blank"
                rel="noreferrer"
                className="flex h-11 items-center rounded-full border-2 border-black bg-white px-3 text-xs font-bold text-black"
              >
                อัลบั้ม
              </a>
            </div>
            {s.error && (
              <p className="mt-2 text-center text-xs font-semibold">
                {s.error}
              </p>
            )}
          </>
        ) : (
          <div className="flex items-center gap-4">
            <button
              onClick={() => play(0)}
              disabled={!tracks?.length}
              aria-label="เริ่มเล่น"
              className="flex h-16 w-16 shrink-0 items-center justify-center rounded-full bg-black text-white disabled:opacity-40"
            >
              <Icon name="play" size={28} />
            </button>
            <div>
              <p className="text-lg font-bold">กดเล่นได้เลย</p>
              <p className="text-sm text-black/60">
                เพลงจริงจากศิลปินอิสระ ฟังฟรี ไม่มีโฆษณา เปิดค้างแล้วไปหน้าอื่นได้
              </p>
            </div>
          </div>
        )}
      </section>

      {/* รายการเพลงในแนวที่เลือก */}
      <section>
        <div className="mb-3 flex items-end justify-between px-1">
          <h2 className="text-xl font-bold">{category.name}</h2>
          <p className="text-sm text-black/50">
            {tracks ? `${tracks.length} เพลง` : ""}
          </p>
        </div>
        {failed ? (
          <p className="rounded-3xl bg-mist p-5 text-sm">
            โหลดรายการเพลงไม่ได้ ลองเช็กเน็ตแล้วกดแนวเพลงอีกครั้ง
          </p>
        ) : !tracks ? (
          <div className="flex flex-col gap-2" aria-label="กำลังโหลด">
            {Array.from({ length: 6 }, (_, i) => (
              <div key={i} className="h-16 animate-pulse rounded-2xl bg-mist" />
            ))}
          </div>
        ) : (
          <ol className="flex flex-col gap-1.5">
            {tracks.slice(0, shown).map((t, i) => {
              const on = current?.id === t.id;
              return (
                <li key={t.id}>
                  <button
                    onClick={() => (on ? player.toggle() : play(i))}
                    className={`flex w-full items-center gap-3 rounded-2xl p-2 text-left transition-colors ${on ? "border-2 border-black" : "hover:bg-mist"}`}
                    style={
                      on
                        ? { background: category.color, color: category.ink }
                        : undefined
                    }
                  >
                    <span className="relative h-12 w-12 shrink-0">
                      <img
                        src={t.cover}
                        alt=""
                        loading="lazy"
                        className="h-12 w-12 rounded-xl bg-mist object-cover"
                      />
                      {on && s.playing && (
                        <span className="eq absolute inset-0 flex items-end justify-center gap-[3px] rounded-xl bg-black/55 pb-2.5">
                          <i className="block h-5 w-[3px] rounded-full bg-white" />
                          <i className="block h-5 w-[3px] rounded-full bg-white" />
                          <i className="block h-5 w-[3px] rounded-full bg-white" />
                        </span>
                      )}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-semibold">
                        {t.title}
                      </span>
                      <span className="block truncate text-sm opacity-60">
                        {t.artist}
                      </span>
                    </span>
                    <span className="shrink-0 text-xs tabular-nums opacity-50">
                      {fmtTime(t.seconds)}
                    </span>
                  </button>
                </li>
              );
            })}
          </ol>
        )}
        {tracks && tracks.length > shown && (
          <button
            onClick={() => setShown((n) => n + 40)}
            className="mt-3 h-12 w-full rounded-full border-2 border-black font-semibold"
          >
            ดูเพิ่มอีก {Math.min(40, tracks.length - shown)} เพลง
          </button>
        )}
      </section>

      <p className="px-1 text-xs leading-relaxed text-black/50">
        เพลงทั้งหมดเป็นผลงานของศิลปินอิสระที่ปล่อยให้ฟังฟรีด้วยสัญญาอนุญาต Creative Commons
        ผ่านค่ายเพลงออนไลน์ใน Internet Archive · ชื่อศิลปินและสัญญาอนุญาตอยู่ในการ์ดเพลง กด
        &ldquo;อัลบั้ม&rdquo; เพื่อไปหน้าต้นทางและสนับสนุนศิลปิน
      </p>
    </div>
  );
}
