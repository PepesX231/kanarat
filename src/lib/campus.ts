// โมเดลโรงเรียน + คำนวณว่าตอนเปลี่ยนคาบ คนจะเดินผ่านตรงไหนแน่นแค่ไหน
// ตำแหน่งอาคารวัดจาก "แผนผังโรงเรียน" ในคู่มือนักเรียนและผู้ปกครอง ปีการศึกษา 2569 (หน้า 162)
// ชั้น/เลขห้องจากหัวข้อ "งานอาคารสถานที่" ในคู่มือเล่มเดียวกัน (หน้า 154-158)
// แผนผังวาดแม่น้ำเจ้าพระยาไว้ด้านบน (จริง ๆ คือทิศตะวันตก) เราวาดตามแผนผังของโรงเรียนให้คุ้นตา

import { TIMETABLE, type ClassTimetable, type Slot } from "./timetable";

/** 1 พิกเซลบนแผนผัง ≈ 0.36 เมตร (เทียบกับภาพดาวเทียม) */
const M = 0.36;
const p = (x: number, y: number): [number, number] => [x * M, y * M];

export const FLOOR_H = 3.6;

export type Building = {
  id: string;
  name: string;
  floors: number;
  rect: [number, number, number, number]; // x0,y0,x1,y1 เมตร
  color: string;
  /** แกนยาวของอาคาร ใช้วางห้องเรียงตามความยาว */
  axis: "x" | "y";
  stairs: [number, number][];
  /** เลขห้องสูงสุดในชั้น (ไว้กระจายตำแหน่งห้อง) */
  roomsPerFloor: number;
  note?: string;
};

const r = (x0: number, y0: number, x1: number, y1: number): [number, number, number, number] => [x0 * M, y0 * M, x1 * M, y1 * M];

export const BUILDINGS: Building[] = [
  { id: "5", name: "อาคาร 5 กุมุทมาศ", floors: 4, rect: r(245, 205, 490, 390), color: "#5fc4b0", axis: "x", stairs: [p(262, 392), p(473, 392)], roomsPerFloor: 9 },
  { id: "6", name: "อาคาร 6 สัตตบุษย์", floors: 4, rect: r(540, 327, 607, 395), color: "#c9a27e", axis: "y", stairs: [p(533, 333), p(533, 390)], roomsPerFloor: 2 },
  {
    id: "1", name: "อาคาร 1 บุษกร", floors: 4, rect: r(540, 433, 607, 725), color: "#f5c93b", axis: "y", stairs: [p(533, 442), p(533, 716)], roomsPerFloor: 8,
    note: "คู่มือปี 2569 บอกว่าอาคาร 1 อยู่ระหว่างรื้อถอน ห้อง 1xx อาจย้ายไปที่อื่นแล้ว",
  },
  { id: "admin", name: "อาคารบริหารทั่วไป", floors: 2, rect: r(540, 728, 607, 760), color: "#f5c93b", axis: "y", stairs: [], roomsPerFloor: 1 },
  { id: "2", name: "อาคาร 2 บุญทริก", floors: 4, rect: r(245, 420, 298, 750), color: "#f0a04b", axis: "y", stairs: [p(305, 428), p(305, 742)], roomsPerFloor: 6 },
  { id: "7", name: "อาคาร 7 ฉลองขวัญ", floors: 6, rect: r(175, 458, 232, 698), color: "#ee6a8f", axis: "y", stairs: [p(240, 470), p(240, 686)], roomsPerFloor: 5 },
  { id: "4", name: "อาคาร 4 ปัทมา", floors: 4, rect: r(70, 698, 238, 750), color: "#9fa8da", axis: "x", stairs: [p(80, 760), p(228, 760)], roomsPerFloor: 4 },
  { id: "3", name: "อาคาร 3 จงกลณี", floors: 4, rect: r(300, 663, 512, 727), color: "#7fd1a0", axis: "x", stairs: [p(310, 655), p(503, 655)], roomsPerFloor: 7 },
];

export const SPOTS = {
  canteenA: { name: "โรงอาหาร (หน้าอาคาร 3)", rect: r(303, 637, 473, 660), at: p(390, 632) },
  canteenB: { name: "โรงอาหาร (หลังอาคาร 3)", rect: r(303, 733, 415, 760), at: p(360, 768) },
  field: { name: "ลานหน้าเสาธง (โดม)", rect: r(318, 397, 473, 585), at: p(395, 520) },
  pier: { name: "ท่าเรือข้ามฟาก", at: p(522, 152) },
  gate: { name: "ประตูหน้าโรงเรียน", at: p(522, 850) },
  sala: { name: "ศาลาสัตตบงกช", rect: r(545, 207, 612, 235), at: p(578, 221) },
};

export const RIVER_EDGE_Y = 175 * M;
export const SITE: [number, number, number, number] = r(55, 175, 625, 870);
export const ROAD: [number, number, number, number] = r(513, 175, 531, 900);

/* ------------------------------------------------------------------ */
/* กราฟทางเดิน                                                          */
/* ------------------------------------------------------------------ */

export type NodeId = string;
export type GNode = { id: NodeId; x: number; y: number; floor: number }; // floor 0 = พื้นดิน, 1.. = ชั้นอาคาร (ชั้น 1 = ระดับพื้น)
export type EdgeKind = "ground" | "road" | "stair" | "corridor";
export type GEdge = { id: string; a: NodeId; b: NodeId; width: number; kind: EdgeKind; name: string; len: number };

const nodes = new Map<NodeId, GNode>();
const edges: GEdge[] = [];
const adj = new Map<NodeId, { to: NodeId; edge: GEdge }[]>();

function addNode(id: NodeId, x: number, y: number, floor = 0) {
  nodes.set(id, { id, x, y, floor });
  adj.set(id, []);
}
function addEdge(a: NodeId, b: NodeId, width: number, kind: EdgeKind, name: string) {
  const A = nodes.get(a)!, B = nodes.get(b)!;
  const flat = Math.hypot(A.x - B.x, A.y - B.y);
  const len = kind === "stair" ? Math.max(flat, 1) + FLOOR_H * 2.5 : flat; // ขึ้นบันได 1 ชั้นเหนื่อยกว่าเดินราบ
  const e: GEdge = { id: `${a}|${b}`, a, b, width, kind, name, len };
  edges.push(e);
  adj.get(a)!.push({ to: b, edge: e });
  adj.get(b)!.push({ to: a, edge: e });
}

// ทางเดินพื้นดินหลัก
const G: Record<string, [number, number]> = {
  pier: p(522, 152), rN: p(522, 240), r6: p(522, 395), r1: p(522, 580), r3: p(522, 690), rS: p(522, 775), gate: p(522, 850),
  nw: p(305, 400), nm: p(395, 395), ne: p(505, 400), sw: p(305, 605), se: p(505, 605),
  flag: p(409, 560), field: p(395, 490),
  ca: SPOTS.canteenA.at, cb: SPOTS.canteenB.at, s4: p(240, 775), sm: p(400, 775),
  w7: p(240, 580), b5w: p(240, 395),
};
for (const [k, [x, y]] of Object.entries(G)) addNode(k, x, y);

const ground: [string, string, number, EdgeKind, string][] = [
  ["pier", "rN", 4, "road", "ทางจากท่าเรือ"],
  ["rN", "r6", 6, "road", "ถนนข้างอาคาร 5-6"],
  ["r6", "r1", 6, "road", "ถนนหน้าอาคาร 1 (ช่วงบน)"],
  ["r1", "r3", 6, "road", "ถนนหน้าอาคาร 1 (ช่วงล่าง)"],
  ["r3", "rS", 6, "road", "ถนนหน้าอาคาร 3"],
  ["rS", "gate", 6, "road", "ทางเข้าประตูหน้า"],
  ["rN", "ne", 4, "ground", "ทางเดินหลังอาคาร 5"],
  ["ne", "r6", 4, "ground", "ทางเดินมุมลานโดมฝั่งถนน"],
  ["nw", "nm", 5, "ground", "ทางเดินหน้าอาคาร 5 (ฝั่งซ้าย)"],
  ["nm", "ne", 5, "ground", "ทางเดินหน้าอาคาร 5 (ฝั่งขวา)"],
  ["nw", "sw", 4, "ground", "ทางเดินระหว่างอาคาร 2 กับลานโดม"],
  ["ne", "se", 4, "ground", "ทางเดินระหว่างลานโดมกับถนน"],
  ["sw", "ca", 4, "ground", "ทางเดินหน้าโรงอาหาร (ฝั่งซ้าย)"],
  ["ca", "se", 4, "ground", "ทางเดินหน้าโรงอาหาร (ฝั่งขวา)"],
  ["se", "r1", 4, "ground", "ทางออกมุมลานโดมไปถนน"],
  ["nm", "field", 12, "ground", "ลานเสาธง"],
  ["field", "flag", 12, "ground", "ลานเสาธง (หน้าเสาธง)"],
  ["sw", "flag", 6, "ground", "ลานเสาธง (ฝั่งอาคาร 2)"],
  ["se", "flag", 6, "ground", "ลานเสาธง (ฝั่งถนน)"],
  ["nw", "b5w", 3, "ground", "ทางเดินมุมอาคาร 2-5"],
  ["b5w", "w7", 3, "ground", "ทางเดินข้างอาคาร 7 (บน)"],
  ["w7", "s4", 3, "ground", "ทางเดินข้างอาคาร 7 (ล่าง)"],
  ["s4", "sm", 4, "ground", "ทางเดินหลังอาคาร 3 (ฝั่งซ้าย)"],
  ["sm", "rS", 4, "ground", "ทางเดินหลังอาคาร 3 (ฝั่งขวา)"],
  ["sm", "cb", 4, "ground", "ทางเข้าโรงอาหารหลังอาคาร 3"],
  ["r3", "se", 3, "ground", "ทางเชื่อมอาคาร 1-3"],
];
for (const [a, b, w, k, n] of ground) addEdge(a, b, w, k, n);

/** ทางลงบันไดแต่ละตัว ต่อเข้าทางเดินพื้นดินที่ใกล้ที่สุด */
const STAIR_LINKS: Record<string, string[]> = {
  "5-0": ["nw", "nm"], "5-1": ["ne", "nm"],
  "6-0": ["r6", "rN"], "6-1": ["r6"],
  "1-0": ["r6", "r1"], "1-1": ["r3", "r1"],
  "2-0": ["nw"], "2-1": ["sw", "s4"],
  "7-0": ["b5w", "w7"], "7-1": ["w7", "s4"],
  "4-0": ["s4"], "4-1": ["s4"],
  "3-0": ["sw", "ca"], "3-1": ["se", "ca"],
};
const SIDE = ["ฝั่งแม่น้ำ", "ฝั่งประตูหน้า"];
const SIDE_X = ["ฝั่งซ้าย", "ฝั่งขวา"];

function roomPos(b: Building, idx: number): [number, number] {
  const [x0, y0, x1, y1] = b.rect;
  const t = Math.min(1, Math.max(0, (idx - 0.5) / b.roomsPerFloor));
  return b.axis === "x" ? [x0 + (x1 - x0) * t, (y0 + y1) / 2] : [(x0 + x1) / 2, y0 + (y1 - y0) * t];
}

for (const b of BUILDINGS) {
  if (b.stairs.length === 0) continue;
  const side = b.axis === "x" ? SIDE_X : SIDE;
  for (let f = 1; f <= b.floors; f++) {
    // ระเบียง: บันได0 - ห้อง1..n - บันได1
    b.stairs.forEach(([x, y], s) => addNode(`${b.id}-s${s}-f${f}`, x, y, f));
    let prev = `${b.id}-s0-f${f}`;
    for (let k = 1; k <= b.roomsPerFloor; k++) {
      const [x, y] = roomPos(b, k);
      const id = `${b.id}-f${f}-r${k}`;
      addNode(id, x, y, f);
      addEdge(prev, id, 2.5, "corridor", `ระเบียงอาคาร ${b.id} ชั้น ${f}`);
      prev = id;
    }
    if (b.stairs.length > 1) addEdge(prev, `${b.id}-s1-f${f}`, 2.5, "corridor", `ระเบียงอาคาร ${b.id} ชั้น ${f}`);
  }
  b.stairs.forEach((_, s) => {
    for (let f = 1; f < b.floors; f++)
      addEdge(`${b.id}-s${s}-f${f}`, `${b.id}-s${s}-f${f + 1}`, 1.8, "stair", `บันไดอาคาร ${b.id} ${side[s]} (ชั้น ${f}-${f + 1})`);
    for (const g of STAIR_LINKS[`${b.id}-${s}`] ?? []) addEdge(`${b.id}-s${s}-f1`, g, 3, "ground", `ทางออกอาคาร ${b.id} ${side[s]}`);
  });
}
// ทางเชื่อมอาคาร 7 กับอาคาร 2 (บนแผนผังมีทางเชื่อม 2 จุด)
addEdge("7-s0-f1", "2-s0-f1", 2.5, "ground", "ทางเชื่อมอาคาร 7-2 (บน)");
addEdge("7-s1-f1", "2-s1-f1", 2.5, "ground", "ทางเชื่อมอาคาร 7-2 (ล่าง)");
addEdge("3-s1-f1", "1-s1-f1", 2.5, "ground", "ทางเชื่อมอาคาร 3-1");

export const GRAPH = { nodes, edges };

/* ------------------------------------------------------------------ */
/* ห้อง → ตำแหน่ง                                                       */
/* ------------------------------------------------------------------ */

export type Place = { node: NodeId; label: string; sub?: string };

const BUILDING_BY_ID = new Map(BUILDINGS.map((b) => [b.id, b]));

export function placeOfRoom(raw: string | null | undefined): Place | null {
  if (!raw) return null;
  const room = raw.replace(/\s/g, "");
  if (/สนาม|ยิม/.test(room)) return { node: "field", label: "ลานโดม" };
  if (/theatre|เธียเตอร์/i.test(room)) return { node: "7-f1-r3", label: "ห้องเธียเตอร์ อาคาร 7" };
  if (/ห[้]?องสมุด|หองสมุด/.test(room)) return { node: "2-f2-r3", label: "ห้องสมุด อาคาร 2" };
  const m = /(\d)(\d)(\d)/.exec(room);
  if (!m) return null;
  const b = BUILDING_BY_ID.get(m[1]);
  if (!b || b.stairs.length === 0) return null;
  const floor = Number(m[2]);
  if (floor < 1 || floor > b.floors) return null;
  const k = Math.min(b.roomsPerFloor, Math.max(1, Number(m[3]) || 1));
  return { node: `${b.id}-f${floor}-r${k}`, label: `ห้อง ${m[0]}`, sub: `${b.name} ชั้น ${floor}` };
}

const FIELD: Place = { node: "flag", label: "หน้าเสาธง" };
const CANTEENS: Place[] = [
  { node: "ca", label: SPOTS.canteenA.name },
  { node: "cb", label: SPOTS.canteenB.name },
];
const PIER: Place = { node: "pier", label: "ท่าเรือข้ามฟาก" };
const GATE: Place = { node: "gate", label: "ประตูหน้า" };

function placeOfSlot(cls: ClassTimetable, slot: Slot): Place | null {
  if (!slot) return null;
  if (slot.type === "class") return placeOfRoom(slot.room) ?? placeOfRoom(cls.homeroom);
  if (slot.type === "lunch") return null; // จัดการแยก (เลือกโรงอาหารที่ใกล้)
  if (slot.type === "activity" && /เสาธง/.test(slot.label)) return FIELD;
  return placeOfRoom(cls.homeroom);
}

/* ------------------------------------------------------------------ */
/* เส้นทางสั้นที่สุด                                                     */
/* ------------------------------------------------------------------ */

const pathCache = new Map<string, { nodes: NodeId[]; edges: GEdge[]; cost: number }>();

export function route(from: NodeId, to: NodeId) {
  const key = `${from}>${to}`;
  const hit = pathCache.get(key);
  if (hit) return hit;
  const dist = new Map<NodeId, number>([[from, 0]]);
  const prev = new Map<NodeId, { n: NodeId; e: GEdge }>();
  const done = new Set<NodeId>();
  // กราฟเล็ก (ไม่กี่ร้อยจุด) ใช้หา min แบบตรง ๆ ได้
  while (true) {
    let u: NodeId | null = null;
    let best = Infinity;
    for (const [n, d] of dist) if (!done.has(n) && d < best) { best = d; u = n; }
    if (u === null || u === to) break;
    done.add(u);
    for (const { to: v, edge } of adj.get(u) ?? []) {
      const nd = best + edge.len;
      if (nd < (dist.get(v) ?? Infinity)) { dist.set(v, nd); prev.set(v, { n: u, e: edge }); }
    }
  }
  const out = { nodes: [] as NodeId[], edges: [] as GEdge[], cost: dist.get(to) ?? Infinity };
  if (out.cost === Infinity) { pathCache.set(key, out); return out; }
  for (let n: NodeId | undefined = to; n; n = prev.get(n)?.n) {
    out.nodes.unshift(n);
    const e = prev.get(n)?.e;
    if (e) out.edges.unshift(e);
  }
  pathCache.set(key, out);
  return out;
}

/* ------------------------------------------------------------------ */
/* จำลองคนเดิน                                                          */
/* ------------------------------------------------------------------ */

/** นักเรียนแต่ละชั้น ปีการศึกษา 2569 (ระบบสารสนเทศ สพฐ. ข้อมูล 10 มิ.ย. 2569) */
const STUDENTS_PER_GRADE = [445, 445, 444, 438, 399, 441];
export const TOTAL_STUDENTS = STUDENTS_PER_GRADE.reduce((a, b) => a + b, 0);
/** สมมติว่าครึ่งหนึ่งมา-กลับทางเรือข้ามฟาก (ข่าว อบจ. บอกว่ามีคนใช้ท่าเรือราว 2,800 คน/วัน) */
export const PIER_SHARE = 0.5;

function classSize(cls: ClassTimetable) {
  const g = Number(cls.id.split("/")[0]);
  const rooms = TIMETABLE.classes.filter((c) => c.id.startsWith(`${g}/`)).length || 12;
  return Math.round((STUDENTS_PER_GRADE[g - 1] ?? 440) / rooms);
}

/** ระดับความแน่นตามเกณฑ์ Fruin (คน/เมตร/นาที) — ทางราบ กับ บันได */
const LOS_WALK = [23, 33, 49, 66];
const LOS_STAIR = [16, 23, 33, 43];
export type Level = 0 | 1 | 2 | 3 | 4;
export const LEVELS = [
  { label: "โล่ง", color: "#22c55e" },
  { label: "เริ่มมีคน", color: "#a3e635" },
  { label: "แน่น", color: "#facc15" },
  { label: "แน่นมาก", color: "#f97316" },
  { label: "ติดหนัก", color: "#ef4444" },
] as const;

export function levelOf(perMeterMinute: number, kind: EdgeKind): Level {
  const t = kind === "stair" ? LOS_STAIR : LOS_WALK;
  let l = 0;
  for (const v of t) if (perMeterMinute > v) l++;
  return l as Level;
}

export type Flow = { classId: string; people: number; from: Place; to: Place; path: ReturnType<typeof route> };
export type Moment = {
  key: string;
  label: string;
  time: string; // "HH.MM"
  minutes: number; // นาทีตั้งแต่เที่ยงคืน
  windowMin: number; // คนทยอยเดินภายในกี่นาที
  flows: Flow[];
};
export type EdgeLoad = { edge: GEdge; people: number; rate: number; level: Level };

function toMin(t: string) {
  const [h, m] = t.split(/[.:]/).map(Number);
  return h * 60 + m;
}

function nearestCanteen(from: NodeId, cls: ClassTimetable) {
  // ม.ต้น/ม.ปลาย กินคนละเวลาอยู่แล้ว แบ่งตามเลขห้องคู่-คี่ให้สองโรงอาหารรับพอ ๆ กัน
  const prefer = Number(cls.id.split("/")[1]) % 2;
  const a = route(from, CANTEENS[0].node).cost, b = route(from, CANTEENS[1].node).cost;
  if (Math.abs(a - b) < 40) return CANTEENS[prefer];
  return a < b ? CANTEENS[0] : CANTEENS[1];
}

function where(cls: ClassTimetable, day: number, i: number, from?: NodeId): Place | null {
  const slot = cls.days[day]?.slots[i];
  if (slot?.type === "lunch") return nearestCanteen(from ?? "field", cls);
  return placeOfSlot(cls, slot ?? null);
}

/** ทุกช่วงที่มีคนเดินพร้อมกันในวันนั้น */
export function momentsOfDay(day: number): Moment[] {
  const periods = TIMETABLE.periods;
  const byTime = new Map<number, Moment>();
  const moment = (minutes: number, label: string, windowMin: number) => {
    let m = byTime.get(minutes);
    if (!m) {
      const hh = String(Math.floor(minutes / 60)).padStart(2, "0");
      const mm = String(minutes % 60).padStart(2, "0");
      m = { key: `${day}-${minutes}`, label, time: `${hh}.${mm}`, minutes, windowMin, flows: [] };
      byTime.set(minutes, m);
    }
    return m;
  };

  for (const cls of TIMETABLE.classes) {
    const slots = cls.days[day]?.slots ?? [];
    const size = classSize(cls);
    const first = slots.findIndex(Boolean);
    let last = -1;
    slots.forEach((s, i) => { if (s) last = i; });
    if (first < 0) continue;

    // มาถึงตอนเช้า: ท่าเรือ/ประตู → ที่แรกของวัน (ส่วนใหญ่หน้าเสาธง)
    const firstPlace = where(cls, day, first);
    if (firstPlace) {
      const m = moment(toMin("07.15"), "มาโรงเรียนตอนเช้า", 20);
      const fromPier = Math.round(size * PIER_SHARE);
      m.flows.push({ classId: cls.id, people: fromPier, from: PIER, to: firstPlace, path: route(PIER.node, firstPlace.node) });
      m.flows.push({ classId: cls.id, people: size - fromPier, from: GATE, to: firstPlace, path: route(GATE.node, firstPlace.node) });
    }

    // เปลี่ยนคาบ
    let here = firstPlace;
    for (let i = first; i < last; i++) {
      const end = toMin(periods[i].time.split("-")[1]);
      const next = where(cls, day, i + 1, here?.node) ?? here;
      if (here && next && next.node !== here.node) {
        const isLunch = cls.days[day].slots[i + 1]?.type === "lunch";
        const m = moment(end, isLunch ? "ไปพักเที่ยง" : "เปลี่ยนคาบ", 2);
        m.flows.push({ classId: cls.id, people: size, from: here, to: next, path: route(here.node, next.node) });
      }
      here = next;
    }

    // เลิกเรียน
    if (here) {
      const end = toMin(periods[last].time.split("-")[1]);
      const m = moment(end, "เลิกเรียน", 3);
      const toPier = Math.round(size * PIER_SHARE);
      m.flows.push({ classId: cls.id, people: toPier, from: here, to: PIER, path: route(here.node, PIER.node) });
      m.flows.push({ classId: cls.id, people: size - toPier, from: here, to: GATE, path: route(here.node, GATE.node) });
    }
  }

  // ป้ายชื่อตามสิ่งที่เกิดมากที่สุดในเวลานั้น
  for (const m of byTime.values()) {
    const leaving = m.flows.filter((f) => f.to === PIER || f.to === GATE).length;
    const lunch = m.flows.filter((f) => CANTEENS.includes(f.to)).length;
    if (m.label !== "มาโรงเรียนตอนเช้า") {
      if (leaving > m.flows.length / 2) { m.label = "เลิกเรียน"; m.windowMin = 3; }
      else if (lunch > 0) m.label = lunch > m.flows.length / 2 ? "ไปพักเที่ยง" : "เปลี่ยนคาบ + พักเที่ยง";
    }
  }
  return [...byTime.values()].sort((a, b) => a.minutes - b.minutes);
}

export function edgeLoads(m: Moment): EdgeLoad[] {
  const people = new Map<string, { edge: GEdge; people: number }>();
  for (const f of m.flows)
    for (const e of f.path.edges) {
      const cur = people.get(e.id) ?? { edge: e, people: 0 };
      cur.people += f.people;
      people.set(e.id, cur);
    }
  return [...people.values()]
    .map(({ edge, people }) => {
      // ความกว้างใช้ได้จริง = กว้างทั้งหมด − ขอบผนัง/ราวข้างละ 30 ซม. (Fruin)
      const rate = people / Math.max(0.8, edge.width - 0.6) / m.windowMin;
      return { edge, people, rate, level: levelOf(rate, edge.kind) };
    })
    .sort((a, b) => b.rate - a.rate);
}

export type Hotspot = EdgeLoad & { floors: [number, number] | null };

/** รวมจุดที่ชื่อเดียวกัน (เช่น บันไดชั้น 1-2, 2-3) เอาค่าที่แน่นสุด และบอกว่าแน่นช่วงชั้นไหน */
export function hotspots(loads: EdgeLoad[], limit = 6): Hotspot[] {
  const byName = new Map<string, Hotspot>();
  for (const l of loads) {
    const name = l.edge.name.replace(/ \(ชั้น \d-\d\)/, "").replace(/ ชั้น \d$/, "");
    const cur = byName.get(name);
    const fa = nodes.get(l.edge.a)!.floor, fb = nodes.get(l.edge.b)!.floor;
    let floors = cur?.floors ?? null;
    if (l.level >= 2 && Math.min(fa, fb) >= 1) {
      const lo = Math.min(fa, fb), hi = Math.max(fa, fb);
      floors = floors ? [Math.min(floors[0], lo), Math.max(floors[1], hi)] : [lo, hi];
    }
    if (!cur || l.rate > cur.rate) byName.set(name, { ...l, edge: { ...l.edge, name }, floors });
    else cur.floors = floors;
  }
  return [...byName.values()].filter((l) => l.level >= 2).sort((a, b) => b.rate - a.rate).slice(0, limit);
}

export type FloorLoad = { building: string; floor: number; level: Level; people: number; rate: number; worst: string };

/** ความแน่นของแต่ละชั้นในแต่ละอาคาร (ดูจากระเบียงชั้นนั้น + บันไดที่ขึ้นลงชั้นนั้น) */
export function floorLoads(loads: EdgeLoad[]) {
  const out = new Map<string, FloorLoad>();
  for (const l of loads) {
    if (l.edge.kind !== "corridor" && l.edge.kind !== "stair") continue;
    const building = l.edge.a.split("-")[0];
    const fl = new Set([nodes.get(l.edge.a)!.floor, nodes.get(l.edge.b)!.floor]);
    for (const floor of fl) {
      if (floor < 1) continue;
      const key = `${building}-${floor}`;
      const cur = out.get(key);
      if (!cur || l.rate > cur.rate) {
        const worst = l.edge.kind === "stair" ? l.edge.name.replace(/^บันไดอาคาร \S+ /, "บันได").replace(/ \(ชั้น.*\)$/, "") : "ระเบียง";
        out.set(key, { building, floor, level: l.level, people: Math.round(l.people), rate: l.rate, worst });
      }
    }
  }
  return out;
}

export const BUILDING_OF = BUILDING_BY_ID;

/** เวลาเดินโดยประมาณ (นาที) ช้าลงตามความแน่น */
export function walkMinutes(path: ReturnType<typeof route>, loads: Map<string, EdgeLoad>) {
  let sec = 0;
  for (const e of path.edges) {
    const lvl = loads.get(e.id)?.level ?? 0;
    const speed = [1.3, 1.15, 0.9, 0.65, 0.4][lvl]; // ม./วินาที
    sec += e.len / speed;
  }
  return Math.max(1, Math.round(sec / 60));
}

/** เส้นทางเลี่ยงจุดแน่น: ทางที่แน่นถูกนับว่ายาวขึ้น */
export function routeAvoiding(from: NodeId, to: NodeId, loads: Map<string, EdgeLoad>) {
  const penalty = [1, 1.1, 1.6, 3, 6];
  const dist = new Map<NodeId, number>([[from, 0]]);
  const prev = new Map<NodeId, { n: NodeId; e: GEdge }>();
  const done = new Set<NodeId>();
  while (true) {
    let u: NodeId | null = null;
    let best = Infinity;
    for (const [n, d] of dist) if (!done.has(n) && d < best) { best = d; u = n; }
    if (u === null || u === to) break;
    done.add(u);
    for (const { to: v, edge } of adj.get(u) ?? []) {
      const nd = best + edge.len * penalty[loads.get(edge.id)?.level ?? 0];
      if (nd < (dist.get(v) ?? Infinity)) { dist.set(v, nd); prev.set(v, { n: u, e: edge }); }
    }
  }
  const out = { nodes: [] as NodeId[], edges: [] as GEdge[], cost: 0 };
  for (let n: NodeId | undefined = to; n; n = prev.get(n)?.n) {
    out.nodes.unshift(n);
    const e = prev.get(n)?.e;
    if (e) { out.edges.unshift(e); out.cost += e.len; }
  }
  return out;
}

export function nodePos(id: NodeId) {
  return nodes.get(id)!;
}
