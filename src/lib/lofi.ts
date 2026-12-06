"use client";
// เครื่องแต่งเพลง lo-fi สดในเบราว์เซอร์ (Web Audio) — เพลงแต่งใหม่ทุกครั้งจากเลขสุ่ม ไม่มีไฟล์เพลง ไม่มีลิขสิทธิ์ใคร ไม่มีโฆษณา
// เล่นต่อได้แม้สลับไปหน้าอื่นในเว็บ เพราะเก็บไว้ระดับโมดูล

export type StationId = "deep" | "study" | "rain" | "morning";

type Station = {
  id: StationId;
  name: string;
  bpm: number;
  root: number; // MIDI
  minor: boolean;
  chords: number[][]; // ระยะครึ่งเสียงจาก root
  drums: "none" | "soft" | "full";
  ep: boolean;
  pad: boolean;
  bells: boolean;
  rain: boolean;
  bright: number; // ความถี่ตัดเสียงสูงของทั้งวง
};

export const STATIONS: Station[] = [
  {
    id: "deep", name: "ใต้น้ำ", bpm: 62, root: 50, minor: false,
    chords: [[0, 4, 7, 11, 14], [-3, 0, 4, 7, 11], [-7, -3, 0, 4, 9], [-5, 0, 2, 7, 9]],
    drums: "none", ep: false, pad: true, bells: true, rain: false, bright: 2600,
  },
  {
    id: "study", name: "อ่านหนังสือ", bpm: 76, root: 53, minor: false,
    chords: [[2, 5, 9, 12, 16], [-5, -1, 2, 5, 9], [0, 4, 7, 11, 14], [-3, 0, 4, 7, 11]],
    drums: "full", ep: true, pad: false, bells: false, rain: false, bright: 3200,
  },
  {
    id: "rain", name: "ฝนหลังเลิกเรียน", bpm: 68, root: 57, minor: true,
    chords: [[0, 3, 7, 10, 14], [-4, 0, 3, 7, 11], [3, 7, 10, 14], [-2, 2, 5, 7, 10]],
    drums: "soft", ep: true, pad: true, bells: false, rain: true, bright: 2400,
  },
  {
    id: "morning", name: "เช้าวันจันทร์", bpm: 90, root: 48, minor: false,
    chords: [[0, 4, 7, 11, 14], [-3, 0, 4, 7, 11], [2, 5, 9, 12, 16], [-5, -1, 2, 5, 9]],
    drums: "full", ep: true, pad: false, bells: true, rain: false, bright: 4200,
  },
];

const PLACES = ["ระเบียงชั้น 4", "ท่าเรือ", "ใต้โดม", "โรงอาหาร", "ห้องสมุด", "ศาลาริมน้ำ", "บันไดอาคาร 7", "หลังห้อง", "สนามบาส", "ป้ายรถเมล์"];
const TIMES = ["ตอนห้าโมงเย็น", "หลังฝนหยุด", "คาบว่าง", "ก่อนสอบ", "วันศุกร์", "ตอนเช้ามืด", "พักเที่ยง", "ตอนเรือออก", "ตอนไฟดับ", "ปลายเทอม"];

function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function trackName(seed: number) {
  const r = rng(seed * 7919);
  return `${PLACES[Math.floor(r() * PLACES.length)]} ${TIMES[Math.floor(r() * TIMES.length)]}`;
}

const hz = (midi: number) => 440 * 2 ** ((midi - 69) / 12);

export type LofiState = { playing: boolean; station: StationId; seed: number; track: string; started: boolean };

let state: LofiState = { playing: false, station: "deep", seed: 1, track: trackName(1), started: false };
const subs = new Set<() => void>();
const emit = () => subs.forEach((f) => f());
const set = (p: Partial<LofiState>) => {
  state = { ...state, ...p };
  emit();
};

let ctx: AudioContext | null = null;
let bus: { master: GainNode; tone: BiquadFilterNode; verb: GainNode; analyser: AnalyserNode; wow: OscillatorNode; wowAmt: GainNode; noise: AudioBuffer } | null = null;
let beds: AudioScheduledSourceNode[] = [];
let timer: ReturnType<typeof setInterval> | null = null;
let step = 0;
let bar = 0;
let nextTime = 0;
let r = rng(1);
let melodyIdx = 0;
const levelBuf = new Uint8Array(256);

function station() {
  return STATIONS.find((s) => s.id === state.station)!;
}

function setup() {
  if (ctx) return;
  ctx = new AudioContext();
  const master = ctx.createGain();
  master.gain.value = 0.75;
  const tone = ctx.createBiquadFilter();
  tone.type = "lowpass";
  const comp = ctx.createDynamicsCompressor();
  comp.threshold.value = -18;
  comp.ratio.value = 3;
  const analyser = ctx.createAnalyser();
  analyser.fftSize = 512;
  master.connect(tone).connect(comp).connect(analyser).connect(ctx.destination);

  // ห้องเสียงก้อง (impulse สร้างเอง)
  const len = ctx.sampleRate * 2.6;
  const ir = ctx.createBuffer(2, len, ctx.sampleRate);
  for (let c = 0; c < 2; c++) {
    const d = ir.getChannelData(c);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len) ** 2.4;
  }
  const conv = ctx.createConvolver();
  conv.buffer = ir;
  const verb = ctx.createGain();
  verb.gain.value = 0.32;
  verb.connect(conv).connect(master);

  // เสียงยืดหดแบบเทปเก่า
  const wow = ctx.createOscillator();
  wow.frequency.value = 0.45;
  const wowAmt = ctx.createGain();
  wowAmt.gain.value = 7;
  wow.connect(wowAmt);
  wow.start();

  const noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
  const nd = noise.getChannelData(0);
  for (let i = 0; i < nd.length; i++) nd[i] = Math.random() * 2 - 1;

  bus = { master, tone, verb, analyser, wow, wowAmt, noise };
}

function out(node: AudioNode, send = 0.25) {
  node.connect(bus!.master);
  if (send > 0) {
    const g = ctx!.createGain();
    g.gain.value = send;
    node.connect(g).connect(bus!.verb);
  }
}

function env(t: number, peak: number, attack: number, decay: number) {
  const g = ctx!.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(peak, t + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, t + attack + decay);
  return g;
}

function ep(midi: number, t: number, vel: number, dur = 1.6) {
  const g = env(t, 0.09 * vel, 0.012, dur);
  const lp = ctx!.createBiquadFilter();
  lp.type = "lowpass";
  lp.frequency.value = 1900;
  for (const [mul, gain] of [[1, 1], [2, 0.18], [3, 0.05]] as const) {
    const o = ctx!.createOscillator();
    o.type = mul === 1 ? "sine" : "triangle";
    o.frequency.value = hz(midi) * mul;
    o.detune.value = (Math.random() - 0.5) * 8;
    bus!.wowAmt.connect(o.detune);
    const og = ctx!.createGain();
    og.gain.value = gain;
    o.connect(og).connect(lp);
    o.start(t);
    o.stop(t + dur + 0.1);
  }
  lp.connect(g);
  out(g, 0.3);
}

function pad(midi: number, t: number, dur: number) {
  const g = ctx!.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(0.028, t + dur * 0.35);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur * 1.15);
  const lp = ctx!.createBiquadFilter();
  lp.type = "lowpass";
  lp.frequency.value = 760;
  for (const d of [-8, 8]) {
    const o = ctx!.createOscillator();
    o.type = "sawtooth";
    o.frequency.value = hz(midi);
    o.detune.value = d;
    bus!.wowAmt.connect(o.detune);
    o.connect(lp);
    o.start(t);
    o.stop(t + dur * 1.2);
  }
  lp.connect(g);
  out(g, 0.6);
}

function bell(midi: number, t: number) {
  const g = env(t, 0.05, 0.005, 2.4);
  for (const [mul, gain] of [[1, 1], [2.76, 0.25], [5.4, 0.08]] as const) {
    const o = ctx!.createOscillator();
    o.frequency.value = hz(midi) * mul;
    const og = ctx!.createGain();
    og.gain.value = gain;
    o.connect(og).connect(g);
    o.start(t);
    o.stop(t + 2.6);
  }
  out(g, 0.7);
}

function bass(midi: number, t: number, dur: number) {
  const g = env(t, 0.22, 0.02, dur);
  const lp = ctx!.createBiquadFilter();
  lp.type = "lowpass";
  lp.frequency.value = 380;
  const o = ctx!.createOscillator();
  o.type = "triangle";
  o.frequency.value = hz(midi);
  o.connect(lp).connect(g);
  o.start(t);
  o.stop(t + dur + 0.1);
  out(g, 0);
}

function noiseHit(t: number, type: BiquadFilterType, freq: number, peak: number, decay: number, send: number) {
  const src = ctx!.createBufferSource();
  src.buffer = bus!.noise;
  const f = ctx!.createBiquadFilter();
  f.type = type;
  f.frequency.value = freq;
  const g = env(t, peak, 0.002, decay);
  src.connect(f).connect(g);
  out(g, send);
  src.start(t, Math.random());
  src.stop(t + decay + 0.05);
}

function kick(t: number, peak = 0.7) {
  const o = ctx!.createOscillator();
  o.frequency.setValueAtTime(115, t);
  o.frequency.exponentialRampToValueAtTime(42, t + 0.13);
  const g = env(t, peak, 0.003, 0.32);
  o.connect(g);
  out(g, 0);
  o.start(t);
  o.stop(t + 0.4);
}

function bubble(t: number) {
  const o = ctx!.createOscillator();
  const f = 300 + Math.random() * 500;
  o.frequency.setValueAtTime(f, t);
  o.frequency.exponentialRampToValueAtTime(f * 2.6, t + 0.07);
  const g = env(t, 0.035, 0.004, 0.08);
  o.connect(g);
  out(g, 0.5);
  o.start(t);
  o.stop(t + 0.12);
}

function startBeds() {
  stopBeds();
  const s = station();
  bus!.tone.frequency.setTargetAtTime(s.bright, ctx!.currentTime, 0.4);
  // เสียงแผ่นเสียงแตก ๆ
  const crackle = ctx!.createBuffer(1, ctx!.sampleRate * 3, ctx!.sampleRate);
  const cd = crackle.getChannelData(0);
  for (let i = 0; i < cd.length; i++) cd[i] = Math.random() < 0.0009 ? (Math.random() * 2 - 1) * 0.9 : (Math.random() * 2 - 1) * 0.012;
  const cs = ctx!.createBufferSource();
  cs.buffer = crackle;
  cs.loop = true;
  const cg = ctx!.createGain();
  cg.gain.value = s.id === "deep" ? 0.15 : 0.35;
  cs.connect(cg).connect(bus!.master);
  cs.start();
  beds.push(cs);
  if (s.rain) {
    const rs = ctx!.createBufferSource();
    rs.buffer = bus!.noise;
    rs.loop = true;
    const lp = ctx!.createBiquadFilter();
    lp.type = "lowpass";
    lp.frequency.value = 1400;
    const hp = ctx!.createBiquadFilter();
    hp.type = "highpass";
    hp.frequency.value = 350;
    const rg = ctx!.createGain();
    rg.gain.value = 0.11;
    rs.connect(lp).connect(hp).connect(rg).connect(bus!.master);
    rs.start();
    beds.push(rs);
  }
}

function stopBeds() {
  for (const b of beds) {
    try {
      b.stop();
    } catch {}
  }
  beds = [];
}

function schedule(t: number, sp: number) {
  const s = station();
  const chord = s.chords[bar % s.chords.length];
  const root = s.root;
  const barDur = sp * 16;

  if (step === 0) {
    if (s.ep) chord.forEach((n, i) => ep(root + n, t + i * 0.018 + r() * 0.01, 0.75 + r() * 0.25, barDur * 0.55));
    if (s.pad) chord.slice(0, 4).forEach((n) => pad(root + n, t, barDur));
    bass(root + chord[0] - 12, t, sp * 7);
  }
  if (step === 10 && s.ep && r() < 0.55) chord.slice(1, 4).forEach((n, i) => ep(root + n, t + i * 0.02, 0.45, sp * 5));
  if (step === 8 && r() < 0.6) bass(root + chord[0] - 12 + (r() < 0.5 ? 7 : 0), t, sp * 6);

  // ทำนองจากสเกลเพนทาโทนิก เดินทีละขั้น
  const scale = s.minor ? [0, 3, 5, 7, 10] : [0, 2, 4, 7, 9];
  if (step % 2 === 0 && r() < (s.drums === "none" ? 0.16 : 0.24)) {
    melodyIdx = Math.max(0, Math.min(9, melodyIdx + Math.round((r() - 0.5) * 3)));
    const note = root + 12 + scale[melodyIdx % 5] + 12 * Math.floor(melodyIdx / 5);
    if (s.bells) bell(note + 12, t);
    else ep(note + 12, t, 0.55, sp * 6);
  }

  if (s.drums !== "none") {
    const soft = s.drums === "soft";
    if (step === 0 || (step === 10 && !soft) || (step === 7 && r() < 0.3)) kick(t, soft ? 0.35 : 0.7);
    if (step === 4 || step === 12) noiseHit(t, "bandpass", 1600, soft ? 0.12 : 0.3, 0.17, 0.4);
    if (step % 2 === 0) noiseHit(t, "highpass", 7200, (soft ? 0.03 : 0.07) * (step % 4 === 0 ? 1 : 0.6), 0.045, 0);
  }
  if (s.id === "deep" && r() < 0.05) bubble(t + r() * sp);
}

function tick() {
  if (!ctx) return;
  const s = station();
  const sp = 60 / s.bpm / 4;
  while (nextTime < ctx.currentTime + 0.15) {
    const swing = step % 2 === 1 ? sp * 0.22 : 0;
    schedule(nextTime + swing, sp);
    nextTime += sp;
    step = (step + 1) % 16;
    if (step === 0) {
      bar++;
      // เปลี่ยนเพลงเองทุก ~3 นาที
      if (bar * 16 * sp > 180) nextTrack();
    }
  }
}

function media() {
  if (typeof navigator === "undefined" || !("mediaSession" in navigator)) return;
  navigator.mediaSession.metadata = new MediaMetadata({ title: state.track, artist: `สถานี ${station().name}`, album: "คณะราษฎร์วันนี้" });
  navigator.mediaSession.playbackState = state.playing ? "playing" : "paused";
  navigator.mediaSession.setActionHandler("play", () => lofi.play());
  navigator.mediaSession.setActionHandler("pause", () => lofi.pause());
  navigator.mediaSession.setActionHandler("nexttrack", () => lofi.next());
}

function nextTrack() {
  const seed = state.seed + 1;
  r = rng(seed);
  bar = 0;
  melodyIdx = 4;
  set({ seed, track: trackName(seed) });
  media();
}

export const lofi = {
  get: () => state,
  subscribe(fn: () => void) {
    subs.add(fn);
    return () => {
      subs.delete(fn);
    };
  },
  async play(id?: StationId) {
    setup();
    await ctx!.resume();
    if (id && id !== state.station) {
      set({ station: id });
      nextTrack();
    }
    if (!state.started) r = rng(state.seed);
    startBeds();
    if (!timer) {
      nextTime = ctx!.currentTime + 0.08;
      step = 0;
      timer = setInterval(tick, 25);
    }
    set({ playing: true, started: true });
    media();
  },
  pause() {
    if (timer) clearInterval(timer);
    timer = null;
    stopBeds();
    ctx?.suspend();
    set({ playing: false });
    media();
  },
  toggle() {
    return state.playing ? lofi.pause() : lofi.play();
  },
  next() {
    nextTrack();
    if (!state.playing) lofi.play();
  },
  /** ความดังตอนนี้ 0–1 ใช้ขยับฟองน้ำในภาพ */
  level() {
    if (!bus || !state.playing) return 0;
    bus.analyser.getByteTimeDomainData(levelBuf);
    let sum = 0;
    for (const v of levelBuf) sum += ((v - 128) / 128) ** 2;
    return Math.min(1, Math.sqrt(sum / levelBuf.length) * 4);
  },
};
