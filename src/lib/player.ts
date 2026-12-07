"use client";
// เครื่องเล่นเพลงตัวเดียวทั้งเว็บ: เล่นต่อได้ตอนสลับหน้า, คุมจากหน้าจอล็อกได้ (Media Session), วัดความดังให้ฉากน้ำขยับตามเพลง
import type { Track } from "./music";

export type PlayerState = {
  queue: Track[];
  index: number;
  category: string | null;
  playing: boolean;
  loading: boolean;
  shuffle: boolean;
  error: string | null;
};

let state: PlayerState = { queue: [], index: -1, category: null, playing: false, loading: false, shuffle: false, error: null };
const subs = new Set<() => void>();
const set = (p: Partial<PlayerState>) => {
  state = { ...state, ...p };
  subs.forEach((f) => f());
};

let audio: HTMLAudioElement | null = null;
let analyser: AnalyserNode | null = null;
let ctx: AudioContext | null = null;
const buf = new Uint8Array(512);

function el() {
  if (audio) return audio;
  audio = new Audio();
  audio.crossOrigin = "anonymous"; // archive.org อนุญาต จึงวัดเสียงได้
  audio.preload = "auto";
  audio.addEventListener("playing", () => set({ playing: true, loading: false, error: null }));
  audio.addEventListener("pause", () => set({ playing: false }));
  audio.addEventListener("waiting", () => set({ loading: true }));
  audio.addEventListener("ended", () => player.next());
  audio.addEventListener("error", () => {
    set({ loading: false, error: "เพลงนี้เปิดไม่ได้ ข้ามไปเพลงถัดไป" });
    setTimeout(() => player.next(), 800);
  });
  return audio;
}

function wire() {
  if (ctx || !audio) return;
  try {
    ctx = new AudioContext();
    const src = ctx.createMediaElementSource(audio);
    analyser = ctx.createAnalyser();
    analyser.fftSize = 1024;
    src.connect(analyser).connect(ctx.destination);
  } catch {
    analyser = null;
  }
}

function media(t: Track) {
  if (!("mediaSession" in navigator)) return;
  navigator.mediaSession.metadata = new MediaMetadata({ title: t.title, artist: t.artist, album: t.album, artwork: [{ src: t.cover, sizes: "180x180" }] });
  navigator.mediaSession.setActionHandler("play", () => player.resume());
  navigator.mediaSession.setActionHandler("pause", () => player.pause());
  navigator.mediaSession.setActionHandler("nexttrack", () => player.next());
  navigator.mediaSession.setActionHandler("previoustrack", () => player.prev());
}

function start(i: number) {
  const t = state.queue[i];
  if (!t) return;
  const a = el();
  wire();
  ctx?.resume();
  a.src = t.url;
  set({ index: i, loading: true, error: null });
  a.play().catch(() => set({ loading: false }));
  media(t);
}

export const player = {
  get: () => state,
  subscribe(fn: () => void) {
    subs.add(fn);
    return () => {
      subs.delete(fn);
    };
  },
  playList(queue: Track[], index: number, category: string) {
    set({ queue, category });
    start(index);
  },
  resume() {
    if (state.index < 0 && state.queue.length) return start(0);
    ctx?.resume();
    el().play().catch(() => {});
  },
  pause() {
    audio?.pause();
  },
  toggle() {
    return state.playing ? player.pause() : player.resume();
  },
  next() {
    if (!state.queue.length) return;
    const i = state.shuffle ? Math.floor(Math.random() * state.queue.length) : (state.index + 1) % state.queue.length;
    start(i);
  },
  prev() {
    if (audio && audio.currentTime > 4) {
      audio.currentTime = 0;
      return;
    }
    start((state.index - 1 + state.queue.length) % state.queue.length);
  },
  toggleShuffle() {
    set({ shuffle: !state.shuffle });
  },
  seek(frac: number) {
    if (audio?.duration) audio.currentTime = frac * audio.duration;
  },
  time() {
    return { now: audio?.currentTime ?? 0, total: audio?.duration ?? 0 };
  },
  /** ความดังตอนนี้ 0–1 */
  level() {
    if (!analyser || !state.playing) return 0;
    analyser.getByteTimeDomainData(buf);
    let sum = 0;
    for (const v of buf) sum += ((v - 128) / 128) ** 2;
    return Math.min(1, Math.sqrt(sum / buf.length) * 3.2);
  },
};
