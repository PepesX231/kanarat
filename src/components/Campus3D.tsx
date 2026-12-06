"use client";

import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import {
  BUILDINGS,
  FLOOR_H,
  GRAPH,
  LEVELS,
  RIVER_EDGE_Y,
  ROAD,
  SITE,
  SPOTS,
  floorLoads,
  nodePos,
  type EdgeLoad,
  type Flow,
  type NodeId,
} from "@/lib/campus";

export type Pin = { a: NodeId; b: NodeId; n: number; text: string; color: string };
export type Focus = { node: NodeId; label: string; path: NodeId[] };

type Props = {
  loads: EdgeLoad[];
  flows: Flow[];
  mine: Flow[];
  myPath?: NodeId[];
  pins: Pin[];
  focus: Focus | null;
  selected: string | null;
  onPick: (building: string | null) => void;
  minutes: number;
  /** โอกาสฝนตก % ของช่วงเวลานี้ (null = ไม่รู้) */
  rain: number | null;
};

/* ------------------------------------------------------------------ */
/* พิกัด: แผนผัง (เมตร) → ฉาก 3D                                        */
/* ------------------------------------------------------------------ */

const CX = (SITE[0] + SITE[2]) / 2;
const CY = (SITE[1] + SITE[3]) / 2;
const W = (x: number) => x - CX;
const Z = (y: number) => y - CY;
/** พื้นที่โรงเรียนทั้งหมด (ล้อมรั้ว) */
const SLAB: [number, number, number, number] = [SITE[0] - 30, SITE[1], SITE[2] + 30, SITE[3] + 40];
const EDGE_Z = Z(RIVER_EDGE_Y);
const RIVER_W = 260;
const MAIN_ROAD = [Z(SLAB[3]) + 7, Z(SLAB[3]) + 19] as const;
const FOV = 45;
const SKY = { clear: "#cfe6fb", rain: "#aeb9c5" };

function heightOf(floor: number) {
  return floor <= 0 ? 0.25 : (floor - 1) * FLOOR_H + 0.55;
}
function v3(id: NodeId) {
  const n = nodePos(id);
  return new THREE.Vector3(W(n.x), heightOf(n.floor), Z(n.y));
}

/** สุ่มแบบกำหนดค่าเริ่มได้ ต้นไม้/บ้านจะอยู่ที่เดิมทุกครั้ง */
function rng(seed: number) {
  return () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/* ------------------------------------------------------------------ */
/* ป้ายชื่อ: ขนาดคงที่บนจอ อ่านง่ายทุกระยะซูม                             */
/* ------------------------------------------------------------------ */

const S = 3; // ความละเอียดของภาพป้าย
type LabelOpts = { text: string; sub?: string; badge?: string; badgeColor?: string; color?: string; subColor?: string; bg?: string; size?: number };

function makeLabel(o: LabelOpts) {
  const size = o.size ?? 12;
  const c = document.createElement("canvas");
  const g = c.getContext("2d")!;
  const font = (w: number, s: number) => `${w} ${Math.round(s * S)}px "Noto Sans Thai", "Sarabun", system-ui, sans-serif`;
  g.font = font(700, size);
  const tw = g.measureText(o.text).width;
  let sw = 0;
  if (o.sub) {
    g.font = font(500, size * 0.88);
    sw = g.measureText(o.sub).width;
  }
  const h = (size + 11) * S;
  const pad = 8 * S;
  const bd = o.badge !== undefined || o.badgeColor ? (size + 5) * S : 0;
  const w = pad + (bd ? bd + 5 * S : 0) + tw + (sw ? 5 * S + sw : 0) + pad;
  c.width = Math.ceil(w);
  c.height = Math.ceil(h + 2 * S);
  g.fillStyle = o.bg ?? "rgba(255,255,255,0.95)";
  g.beginPath();
  g.roundRect(S, S, c.width - 2 * S, h, h / 2);
  g.fill();
  g.strokeStyle = "rgba(15,23,42,0.18)";
  g.lineWidth = S;
  g.stroke();
  let x = pad;
  const cy = S + h / 2 + S * 0.6;
  g.textBaseline = "middle";
  if (bd) {
    g.fillStyle = o.badgeColor ?? "#1e3a8a";
    g.beginPath();
    g.arc(x + bd / 2, S + h / 2, bd / 2, 0, Math.PI * 2);
    g.fill();
    if (o.badge) {
      g.font = font(800, size * 0.92);
      g.textAlign = "center";
      g.lineWidth = S * 2.2;
      g.strokeStyle = "rgba(0,0,0,0.35)";
      g.strokeText(o.badge, x + bd / 2, cy);
      g.fillStyle = "#fff";
      g.fillText(o.badge, x + bd / 2, cy);
      g.textAlign = "left";
    }
    x += bd + 5 * S;
  }
  g.font = font(700, size);
  g.fillStyle = o.color ?? "#0f172a";
  g.fillText(o.text, x, cy);
  x += tw;
  if (o.sub) {
    g.font = font(500, size * 0.88);
    g.fillStyle = o.subColor ?? "#475569";
    g.fillText(o.sub, x + 5 * S, cy);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.minFilter = THREE.LinearFilter;
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, depthTest: false, transparent: true, sizeAttenuation: false }));
  s.userData.px = [c.width / S, c.height / S];
  s.center.set(0.5, 0);
  s.renderOrder = 20;
  return s;
}

/** ป้ายหลายบรรทัดแบบแผงลิฟต์: บอกทุกชั้นของอาคารในป้ายเดียว ไม่ทับกัน */
function makePanel(title: string, rows: { dot: string; text: string; sub: string }[]) {
  const size = 11;
  const c = document.createElement("canvas");
  const g = c.getContext("2d")!;
  const font = (w: number, s: number) => `${w} ${Math.round(s * S)}px "Noto Sans Thai", "Sarabun", system-ui, sans-serif`;
  const rowH = (size + 9) * S, pad = 8 * S, dot = 10 * S;
  g.font = font(700, size);
  let w = g.measureText(title).width;
  for (const r of rows) {
    g.font = font(700, size);
    const a = g.measureText(r.text).width;
    g.font = font(500, size * 0.9);
    w = Math.max(w, dot + 6 * S + a + 6 * S + g.measureText(r.sub).width);
  }
  c.width = Math.ceil(w + pad * 2);
  c.height = Math.ceil(rowH * (rows.length + 1) + pad);
  g.fillStyle = "rgba(255,255,255,0.96)";
  g.beginPath();
  g.roundRect(S, S, c.width - 2 * S, c.height - 2 * S, 10 * S);
  g.fill();
  g.strokeStyle = "rgba(15,23,42,0.2)";
  g.lineWidth = S;
  g.stroke();
  g.textBaseline = "middle";
  g.fillStyle = "#0f172a";
  g.font = font(800, size);
  g.fillText(title, pad, pad / 2 + rowH / 2);
  rows.forEach((r, i) => {
    const y = pad / 2 + rowH * (i + 1) + rowH / 2;
    g.fillStyle = r.dot;
    g.beginPath();
    g.roundRect(pad, y - dot / 2, dot, dot, 2 * S);
    g.fill();
    g.fillStyle = "#0f172a";
    g.font = font(700, size);
    g.fillText(r.text, pad + dot + 6 * S, y + S * 0.6);
    const tw = g.measureText(r.text).width;
    g.fillStyle = "#475569";
    g.font = font(500, size * 0.9);
    g.fillText(r.sub, pad + dot + 12 * S + tw, y + S * 0.6);
  });
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.minFilter = THREE.LinearFilter;
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, depthTest: false, transparent: true, sizeAttenuation: false }));
  s.userData.px = [c.width / S, c.height / S];
  s.renderOrder = 23;
  return s;
}

function sizeLabel(s: THREE.Sprite, viewH: number) {
  const [w, h] = s.userData.px as [number, number];
  const k = (2 * Math.tan((FOV * Math.PI) / 360)) / Math.max(200, viewH);
  s.scale.set(w * k, h * k, 1);
}

/* ------------------------------------------------------------------ */
/* ชิ้นส่วนฉาก                                                          */
/* ------------------------------------------------------------------ */

function box(w: number, h: number, d: number, color: string, opts: { x?: number; y?: number; z?: number; opacity?: number; shadow?: boolean } = {}) {
  const m = new THREE.Mesh(
    new THREE.BoxGeometry(w, h, d),
    new THREE.MeshLambertMaterial({ color, transparent: (opts.opacity ?? 1) < 1, opacity: opts.opacity ?? 1 }),
  );
  m.position.set(opts.x ?? 0, (opts.y ?? 0) + h / 2, opts.z ?? 0);
  if (opts.shadow !== false) {
    m.castShadow = true;
    m.receiveShadow = true;
  }
  return m;
}
function rectBox(rect: [number, number, number, number], y: number, h: number, color: string, opacity = 1) {
  const [x0, y0, x1, y1] = rect;
  return box(x1 - x0, h, y1 - y0, color, { x: W((x0 + x1) / 2), y, z: Z((y0 + y1) / 2), opacity });
}

/** แท่งเชื่อมจุด a→b */
function bar(a: THREE.Vector3, b: THREE.Vector3, thick: number, high: number, color: string, opacity = 1, lit = false) {
  const len = a.distanceTo(b);
  const opts = { color, transparent: opacity < 1, opacity };
  const m = new THREE.Mesh(
    new THREE.BoxGeometry(thick, high, Math.max(len, 0.1)),
    lit ? new THREE.MeshLambertMaterial(opts) : new THREE.MeshBasicMaterial(opts),
  );
  m.position.copy(a).add(b).multiplyScalar(0.5);
  m.lookAt(b);
  return m;
}

function windowTexture() {
  const c = document.createElement("canvas");
  c.width = 128;
  c.height = 96;
  const g = c.getContext("2d")!;
  g.fillStyle = "#ffffff";
  g.fillRect(0, 0, 128, 96);
  g.fillStyle = "#c7ccd4";
  g.fillRect(0, 88, 128, 8); // ขอบพื้น
  g.fillStyle = "#5b6b82";
  g.fillRect(14, 22, 44, 46);
  g.fillRect(70, 22, 44, 46);
  g.fillStyle = "#8aa0bd";
  g.fillRect(14, 22, 44, 10);
  g.fillRect(70, 22, 44, 10);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}

/**
 * ลานหน้าเสาธง: ลานปูนใต้โดม มีเส้นสนามฟุตซอล + สนามบาส ซ้อนกัน คำว่า "คณะราษฎร์" กลางลาน
 * (ตามที่นักเรียนเล่า ยังไม่ได้เทียบรูปจริง) · courtY = ช่วงความลึกของสนามในลาน [เริ่ม, จบ] หน่วยเมตร
 */
function courtTexture(w: number, d: number, courtY: [number, number]) {
  const c = document.createElement("canvas");
  const k = 8;
  c.width = Math.round(w * k);
  c.height = Math.round(d * k);
  const g = c.getContext("2d")!;
  g.fillStyle = "#c9d2da";
  g.fillRect(0, 0, c.width, c.height);
  // พื้นสนามทาสี
  const cx = c.width / 2;
  const cy = ((courtY[0] + courtY[1]) / 2) * k;
  const L = (courtY[1] - courtY[0]) * k;
  const Wd = Math.min(22, w - 6) * k;
  g.fillStyle = "#4f7fae";
  g.fillRect(cx - Wd / 2 - 1.5 * k, cy - L / 2 - 1.5 * k, Wd + 3 * k, L + 3 * k);
  g.fillStyle = "#3f6f9f";
  g.fillRect(cx - Wd / 2, cy - L / 2, Wd, L);
  // เส้นฟุตซอล (ขาว)
  g.strokeStyle = "rgba(255,255,255,0.95)";
  g.lineWidth = 0.14 * k;
  g.strokeRect(cx - Wd / 2, cy - L / 2, Wd, L);
  g.beginPath();
  g.moveTo(cx - Wd / 2, cy);
  g.lineTo(cx + Wd / 2, cy);
  g.stroke();
  for (const s of [-1, 1]) {
    g.beginPath();
    g.arc(cx, cy + (s * L) / 2, 6 * k, s < 0 ? 0 : Math.PI, s < 0 ? Math.PI : Math.PI * 2);
    g.stroke();
  }
  // เส้นบาส (เหลือง) 28 x 15
  const bl = Math.min(28, L / k - 4) * k;
  const bw = 15 * k;
  g.strokeStyle = "#ffd34d";
  g.strokeRect(cx - bw / 2, cy - bl / 2, bw, bl);
  for (const s of [-1, 1]) {
    const by = cy + (s * bl) / 2;
    g.strokeRect(cx - 2.45 * k, s < 0 ? by : by - 5.8 * k, 4.9 * k, 5.8 * k);
    g.beginPath();
    g.arc(cx, by - s * 1.6 * k, 6.75 * k, s < 0 ? 0.12 : Math.PI + 0.12, s < 0 ? Math.PI - 0.12 : Math.PI * 2 - 0.12);
    g.stroke();
  }
  // คำว่า คณะราษฎร์ กลางลาน
  g.fillStyle = "rgba(255,255,255,0.92)";
  g.font = `700 ${4.2 * k}px "IBM Plex Sans Thai", "Noto Sans Thai", Tahoma, sans-serif`;
  g.textAlign = "center";
  g.textBaseline = "middle";
  g.fillText("คณะราษฎร์", cx, cy + L / 4);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

function thaiFlag() {
  const c = document.createElement("canvas");
  c.width = 90;
  c.height = 60;
  const g = c.getContext("2d")!;
  const rows = ["#a51931", "#f4f5f8", "#2d2a4a", "#2d2a4a", "#f4f5f8", "#a51931"];
  rows.forEach((col, i) => {
    g.fillStyle = col;
    g.fillRect(0, i * 10, 90, 10);
  });
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function boat(len: number, beam: number, hull: string, cabin: string) {
  const g = new THREE.Group();
  g.add(box(beam, 1.4, len, hull, { y: -0.6 }));
  g.add(box(beam * 0.75, 1.8, len * 0.45, cabin, { y: 0.8, z: -len * 0.1 }));
  return g;
}

function car(color: string) {
  const g = new THREE.Group();
  g.add(box(4.2, 1, 1.9, color, { y: 0.3 }));
  g.add(box(2.3, 0.8, 1.7, "#dbeafe", { y: 1.3, x: -0.2 }));
  return g;
}

/** ห่างจากเส้นตรง (ใช้กันต้นไม้ขึ้นกลางทางเดิน) */
function distSeg(px: number, pz: number, ax: number, az: number, bx: number, bz: number) {
  const dx = bx - ax, dz = bz - az;
  const t = Math.max(0, Math.min(1, ((px - ax) * dx + (pz - az) * dz) / (dx * dx + dz * dz || 1)));
  return Math.hypot(px - (ax + t * dx), pz - (az + t * dz));
}

function inRect(x: number, y: number, r: readonly number[], pad = 0) {
  return x > r[0] - pad && x < r[2] + pad && y > r[1] - pad && y < r[3] + pad;
}

/** จุดในแผนผัง (เมตร) ที่ว่างพอจะปลูกต้นไม้ได้ */
function freeInsideSchool(mx: number, my: number) {
  if (!inRect(mx, my, [SLAB[0] + 3, SLAB[1] + 3, SLAB[2] - 3, SLAB[3] - 3])) return false;
  if (BUILDINGS.some((b) => inRect(mx, my, b.rect, 3.5))) return false;
  if (inRect(mx, my, SPOTS.field.rect, 2) || inRect(mx, my, SPOTS.canteenA.rect, 2.5) || inRect(mx, my, SPOTS.canteenB.rect, 2.5)) return false;
  if (inRect(mx, my, SPOTS.sala.rect, 3) || inRect(mx, my, ROAD, 2.5)) return false;
  if (Math.hypot(mx - SPOTS.pier.at[0], my - SPOTS.pier.at[1]) < 14) return false;
  for (const e of GRAPH.edges) {
    if (e.kind === "stair" || e.kind === "corridor") continue;
    const A = nodePos(e.a), B = nodePos(e.b);
    if (distSeg(mx, my, A.x, A.y, B.x, B.y) < e.width / 2 + 2) return false;
  }
  return true;
}

/* ------------------------------------------------------------------ */

type Core = {
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  controls: OrbitControls;
  sun: THREE.DirectionalLight;
  hemi: THREE.HemisphereLight;
  viewH: number;
  plates: Map<string, THREE.Mesh>;
  walls: Map<string, THREE.MeshLambertMaterial[]>;
  ticks: Set<(t: number, dt: number) => void>;
  flyTo: (target: THREE.Vector3, dist?: number) => void;
  back: number;
};

function disposeGroup(group: THREE.Object3D) {
  group.traverse((o) => {
    const m = o as THREE.Mesh;
    m.geometry?.dispose?.();
    const mat = m.material as THREE.Material | THREE.Material[] | undefined;
    (Array.isArray(mat) ? mat : mat ? [mat] : []).forEach((x) => {
      (x as THREE.SpriteMaterial).map?.dispose();
      x.dispose();
    });
  });
}

export default function Campus3D({ loads, flows, mine, myPath, pins, focus, selected, onPick, minutes, rain }: Props) {
  const host = useRef<HTMLDivElement>(null);
  const core = useRef<Core | null>(null);
  const pickRef = useRef(onPick);
  useEffect(() => {
    pickRef.current = onPick;
  }, [onPick]);
  const floors = useMemo(() => floorLoads(loads), [loads]);

  /* ---------------- ฉากคงที่ ---------------- */
  useEffect(() => {
    const el = host.current!;
    const renderer = new THREE.WebGLRenderer({ antialias: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setSize(el.clientWidth, el.clientHeight);
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    el.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(SKY.clear);
    scene.fog = new THREE.Fog(SKY.clear, 380, 1150);
    const camera = new THREE.PerspectiveCamera(FOV, el.clientWidth / el.clientHeight, 1, 3000);
    // จอแนวตั้ง (มือถือ) ถอยกล้องออกให้เห็นทั้งโรงเรียน
    const aspect = el.clientWidth / el.clientHeight;
    const back = aspect < 1.2 ? Math.min(2, 1.25 / Math.max(0.5, aspect)) : 1;
    camera.position.set(110 * back, 150 * back, 200 * back);
    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.maxPolarAngle = Math.PI / 2.2;
    controls.minDistance = 25;
    controls.maxDistance = 560;
    controls.target.set(0, 0, 15);

    const hemi = new THREE.HemisphereLight("#ffffff", "#7f9f6a", 1.5);
    scene.add(hemi);
    const sun = new THREE.DirectionalLight("#fff6e5", 1.7);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    Object.assign(sun.shadow.camera, { left: -230, right: 230, top: 230, bottom: -230, near: 10, far: 900 });
    sun.shadow.bias = -0.0006;
    sun.shadow.normalBias = 0.6;
    scene.add(sun, sun.target);

    const ticks = new Set<(t: number, dt: number) => void>();

    // ---- พื้นรอบ ๆ, แม่น้ำ, ถนน
    const land = new THREE.Mesh(new THREE.PlaneGeometry(5000, 5000), new THREE.MeshLambertMaterial({ color: "#a7c98c" }));
    land.rotation.x = -Math.PI / 2;
    land.position.y = -1;
    land.receiveShadow = true;
    scene.add(land);

    const water = new THREE.Mesh(
      new THREE.PlaneGeometry(5000, RIVER_W),
      new THREE.MeshPhongMaterial({ color: "#3d97cf", shininess: 90, specular: "#d6ecff" }),
    );
    water.rotation.x = -Math.PI / 2;
    water.position.set(0, -0.8, EDGE_Z - RIVER_W / 2);
    scene.add(water);
    // เขื่อนริมน้ำสองฝั่ง
    scene.add(box(5000, 1.6, 2, "#b9b6aa", { y: -1, z: EDGE_Z }));
    scene.add(box(5000, 1.6, 2, "#b9b6aa", { y: -1, z: EDGE_Z - RIVER_W }));
    // ประกายน้ำ
    const glint = new THREE.InstancedMesh(new THREE.PlaneGeometry(6, 0.35), new THREE.MeshBasicMaterial({ color: "#e0f2fe", transparent: true, opacity: 0.7 }), 140);
    const gr = rng(7);
    const gm = new THREE.Object3D();
    const glints = Array.from({ length: 140 }, () => ({ x: gr() * 1400 - 700, z: EDGE_Z - 8 - gr() * (RIVER_W - 16), s: 0.5 + gr() }));
    scene.add(glint);
    ticks.add((t) => {
      glints.forEach((g, i) => {
        gm.position.set(((g.x + t * 0.004 * g.s + 700) % 1400) - 700, -0.7, g.z);
        gm.rotation.set(-Math.PI / 2, 0, 0);
        gm.scale.set(g.s, 1, 1);
        gm.updateMatrix();
        glint.setMatrixAt(i, gm.matrix);
      });
      glint.instanceMatrix.needsUpdate = true;
    });

    // ถนนใหญ่หน้าโรงเรียน + ถนนในโรงเรียน
    scene.add(box(5000, 0.1, MAIN_ROAD[1] - MAIN_ROAD[0], "#5b6472", { y: -0.95, z: (MAIN_ROAD[0] + MAIN_ROAD[1]) / 2 }));
    const dash = new THREE.InstancedMesh(new THREE.BoxGeometry(4, 0.05, 0.3), new THREE.MeshBasicMaterial({ color: "#f8fafc" }), 160);
    const dm = new THREE.Object3D();
    for (let i = 0; i < 160; i++) {
      dm.position.set(-800 + i * 10, -0.85, (MAIN_ROAD[0] + MAIN_ROAD[1]) / 2);
      dm.updateMatrix();
      dash.setMatrixAt(i, dm.matrix);
    }
    scene.add(dash);

    // ---- พื้นโรงเรียน
    scene.add(rectBox(SLAB, -1, 1, "#d7e6c6"));
    scene.add(rectBox([ROAD[0], ROAD[1], ROAD[2], SLAB[3]], 0, 0.1, "#6b7280"));
    scene.add(box(ROAD[2] - ROAD[0], 0.2, MAIN_ROAD[0] - Z(SLAB[3]) + 0.5, "#6b7280", { x: W((ROAD[0] + ROAD[2]) / 2), y: -1, z: (Z(SLAB[3]) + MAIN_ROAD[0]) / 2 }));

    // รั้ว + ประตู
    const fence = "#efe7d2";
    const [fx0, fz0, fx1, fz1] = [W(SLAB[0]), Z(SLAB[1]), W(SLAB[2]), Z(SLAB[3])];
    const gx0 = W(ROAD[0]) - 2, gx1 = W(ROAD[2]) + 2;
    scene.add(box(0.4, 1.8, fz1 - fz0, fence, { x: fx0, z: (fz0 + fz1) / 2 }));
    scene.add(box(0.4, 1.8, fz1 - fz0, fence, { x: fx1, z: (fz0 + fz1) / 2 }));
    scene.add(box(gx0 - fx0, 1.8, 0.4, fence, { x: (fx0 + gx0) / 2, z: fz1 }));
    scene.add(box(fx1 - gx1, 1.8, 0.4, fence, { x: (gx1 + fx1) / 2, z: fz1 }));
    for (const x of [gx0, gx1]) scene.add(box(1.4, 5.5, 1.4, "#1e3a8a", { x, z: fz1 }));
    scene.add(box(gx1 - gx0 + 1.4, 1.2, 1.4, "#1e3a8a", { x: (gx0 + gx1) / 2, y: 5.5, z: fz1 }));

    // ทางเดินปูพื้น
    for (const e of GRAPH.edges) {
      if (e.kind !== "ground" || /^(สนาม|ลานเสาธง)/.test(e.name)) continue;
      const m = bar(v3(e.a).setY(0.02), v3(e.b).setY(0.02), e.width, 0.06, "#eee7d8", 1, true);
      m.receiveShadow = true;
      scene.add(m);
    }

    // ลานหน้าเสาธง: ลานใต้โดม + สนามบาส/ฟุตซอล + เวที ด้านหน้าเปิดโล่งให้เสาธง
    {
      const [x0, y0, x1, y1] = SPOTS.field.rect;
      const fw = x1 - x0;
      const fd = y1 - y0;
      const domeY: [number, number] = [1, fd - 15]; // โดมคลุมส่วนหลัง เว้นหน้าเสาธง
      const stageD = 8;
      const f = new THREE.Mesh(
        new THREE.PlaneGeometry(fw, fd),
        new THREE.MeshLambertMaterial({ map: courtTexture(fw, fd, [domeY[0] + stageD + 2, domeY[1] - 1]) }),
      );
      f.rotation.x = -Math.PI / 2;
      f.position.set(W((x0 + x1) / 2), 0.05, Z((y0 + y1) / 2));
      f.receiveShadow = true;
      scene.add(f);

      // โดม: หลังคาโค้งโปร่งแสง + โครงเหล็ก + เสา
      const span = fw - 4;
      const len = domeY[1] - domeY[0];
      const zMid = Z(y0 + (domeY[0] + domeY[1]) / 2);
      const xMid = W((x0 + x1) / 2);
      const postH = 6.5;
      const rise = 0.38;
      const shell = new THREE.Mesh(
        new THREE.CylinderGeometry(span / 2, span / 2, len, 40, 1, true, -Math.PI / 2, Math.PI),
        new THREE.MeshLambertMaterial({ color: "#e8eef4", transparent: true, opacity: 0.3, side: THREE.DoubleSide, depthWrite: false }),
      );
      shell.rotation.x = -Math.PI / 2;
      shell.scale.set(1, 1, rise);
      shell.position.set(xMid, postH, zMid);
      scene.add(shell);
      const steel = new THREE.MeshLambertMaterial({ color: "#5b6b7c" });
      const ribs = Math.max(4, Math.round(len / 7));
      for (let i = 0; i <= ribs; i++) {
        const z = zMid - len / 2 + (len * i) / ribs;
        const rib = new THREE.Mesh(new THREE.TorusGeometry(span / 2, 0.22, 6, 40, Math.PI), steel);
        rib.scale.set(1, rise, 1);
        rib.position.set(xMid, postH, z);
        scene.add(rib);
        for (const s of [-1, 1]) {
          const post = new THREE.Mesh(new THREE.BoxGeometry(0.5, postH, 0.5), steel);
          post.position.set(xMid + (s * span) / 2, postH / 2, z);
          post.castShadow = true;
          scene.add(post);
        }
      }
      for (const s of [-1, 1]) scene.add(box(0.35, 0.35, len, "#5b6b7c", { x: xMid + (s * span) / 2, y: postH, z: zMid }));

      // เวทีท้ายลาน หันหน้าไปทางเสาธง
      const sz = Z(y0 + domeY[0] + stageD / 2);
      scene.add(box(Math.min(24, span - 6), 1.4, stageD, "#9a6b47", { x: xMid, z: sz }));
      scene.add(box(Math.min(24, span - 6), 5, 0.5, "#1e293b", { x: xMid, y: 1.4, z: sz - stageD / 2 + 0.25 }));
      scene.add(box(5, 0.7, 1.6, "#9a6b47", { x: xMid, z: sz + stageD / 2 + 0.8 }));
      const fp = nodePos("flag");
      scene.add(box(2.4, 0.6, 2.4, "#e5e7eb", { x: W(fp.x), z: Z(fp.y) }));
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.16, 13, 8), new THREE.MeshLambertMaterial({ color: "#f8fafc" }));
      pole.position.set(W(fp.x), 6.5, Z(fp.y));
      pole.castShadow = true;
      scene.add(pole);
      const flag = new THREE.Mesh(new THREE.PlaneGeometry(3.3, 2.2, 8, 1), new THREE.MeshLambertMaterial({ map: thaiFlag(), side: THREE.DoubleSide }));
      flag.position.set(W(fp.x) + 1.7, 11.8, Z(fp.y));
      scene.add(flag);
      const base = (flag.geometry.attributes.position.array as Float32Array).slice();
      ticks.add((t) => {
        const p = flag.geometry.attributes.position as THREE.BufferAttribute;
        for (let i = 0; i < p.count; i++) {
          const x = base[i * 3];
          p.setZ(i, (Math.sin(t / 260 + x * 2) * 0.25 * (x + 1.65)) / 3.3);
        }
        p.needsUpdate = true;
      });
    }

    // โรงอาหาร: ตัวอาคารเปิดโล่ง + หลังคา
    for (const c of [SPOTS.canteenA, SPOTS.canteenB]) {
      const [x0, y0, x1, y1] = c.rect;
      scene.add(rectBox(c.rect, 0, 3.2, "#efe3ff", 0.85));
      scene.add(box(x1 - x0 + 2, 0.6, y1 - y0 + 2, "#8b7bc2", { x: W((x0 + x1) / 2), y: 3.2, z: Z((y0 + y1) / 2) }));
    }
    // ศาลา
    {
      const [x0, y0, x1, y1] = SPOTS.sala.rect;
      scene.add(rectBox(SPOTS.sala.rect, 0, 3, "#fde7b0"));
      const roof = new THREE.Mesh(new THREE.ConeGeometry(Math.SQRT1_2, 1, 4), new THREE.MeshLambertMaterial({ color: "#b91c1c" }));
      roof.rotation.y = Math.PI / 4;
      roof.scale.set(x1 - x0 + 3, 4, y1 - y0 + 3);
      roof.position.set(W((x0 + x1) / 2), 5, Z((y0 + y1) / 2));
      roof.castShadow = true;
      scene.add(roof);
    }

    // ท่าเรือสองฝั่ง + เรือข้ามฟาก
    const [px, py] = SPOTS.pier.at;
    const pierX = W(px), pierZ = Z(py);
    scene.add(box(9, 0.7, EDGE_Z - pierZ + 9, "#8b5a2b", { x: pierX, y: -0.6, z: (pierZ - 8 + EDGE_Z) / 2 }));
    scene.add(box(8, 0.4, 8, "#1e40af", { x: pierX, y: 3, z: pierZ - 3 }));
    const farZ = EDGE_Z - RIVER_W;
    scene.add(box(9, 0.7, 16, "#8b5a2b", { x: pierX, y: -0.6, z: farZ + 7 }));
    const ferry = boat(12, 5, "#f8fafc", "#2563eb");
    scene.add(ferry);
    const zA = pierZ - 12, zB = farZ + 18;
    ticks.add((t) => {
      const c = (t / 1000) % 40;
      const ease = (u: number) => u * u * (3 - 2 * u);
      const z = c < 8 ? zA : c < 20 ? zA + (zB - zA) * ease((c - 8) / 12) : c < 28 ? zB : zB + (zA - zB) * ease((c - 28) / 12);
      ferry.position.set(pierX, -0.4 + Math.sin(t / 600) * 0.15, z);
      ferry.rotation.y = c < 20 ? Math.PI : 0;
    });
    // เรือลากจูงในแม่น้ำ
    const barges = [
      { g: boat(34, 8, "#7c4a24", "#e2e8f0"), z: EDGE_Z - 85, v: 0.006, o: 0 },
      { g: boat(28, 7, "#475569", "#facc15"), z: EDGE_Z - 175, v: -0.008, o: 400 },
    ];
    for (const b of barges) scene.add(b.g);
    ticks.add((t) => {
      for (const b of barges) {
        const x = ((((t * b.v + b.o) % 1400) + 1400) % 1400) - 700;
        b.g.position.set(x, -0.4 + Math.sin(t / 700 + b.o) * 0.12, b.z);
        b.g.rotation.y = b.v > 0 ? Math.PI / 2 : -Math.PI / 2;
      }
    });

    // รถบนถนนใหญ่
    const carColors = ["#ef4444", "#f8fafc", "#1f2937", "#3b82f6", "#f59e0b", "#94a3b8", "#10b981"];
    const cars = Array.from({ length: 16 }, (_, i) => {
      const g = car(carColors[i % carColors.length]);
      scene.add(g);
      return { g, lane: i % 2, o: i * 97, v: 0.012 + (i % 3) * 0.003 };
    });
    ticks.add((t) => {
      for (const c of cars) {
        const dir = c.lane ? 1 : -1;
        const x = ((((t * c.v * dir + c.o * 9) % 1300) + 1300) % 1300) - 650;
        c.g.position.set(x, -0.9, c.lane ? MAIN_ROAD[0] + 3 : MAIN_ROAD[1] - 3);
        c.g.rotation.y = c.lane ? 0 : Math.PI;
      }
    });

    // ---- บ้านเรือน + ต้นไม้รอบโรงเรียน
    const r = rng(2569);
    const trees: { x: number; z: number; s: number; y: number }[] = [];
    const houses: { x: number; z: number; w: number; d: number; h: number; rh: number; c: number; rc: number }[] = [];
    // ต้นไม้ในโรงเรียน: แนวรั้ว + จุดว่าง
    for (let x = SLAB[0] + 4; x < SLAB[2] - 4; x += 8) {
      for (const y of [SLAB[1] + 4, SLAB[3] - 4]) if (freeInsideSchool(x, y)) trees.push({ x: W(x), z: Z(y), s: 0.9 + r() * 0.4, y: 0 });
    }
    for (let y = SLAB[1] + 4; y < SLAB[3] - 4; y += 8) {
      for (const x of [SLAB[0] + 4, SLAB[2] - 4]) if (freeInsideSchool(x, y)) trees.push({ x: W(x), z: Z(y), s: 0.9 + r() * 0.4, y: 0 });
    }
    for (let i = 0, kept = 0; i < 900 && kept < 90; i++) {
      const x = SLAB[0] + r() * (SLAB[2] - SLAB[0]), y = SLAB[1] + r() * (SLAB[3] - SLAB[1]);
      if (freeInsideSchool(x, y) && !trees.some((t) => Math.hypot(t.x - W(x), t.z - Z(y)) < 6)) {
        trees.push({ x: W(x), z: Z(y), s: 0.8 + r() * 0.6, y: 0 });
        kept++;
      }
    }
    // ชุมชนรอบ ๆ (สองฝั่งแม่น้ำ)
    const HOUSE = ["#f5f0e6", "#ead9c6", "#f3e1d2", "#dfe7ee", "#efe6d8", "#e8d4c0", "#f1eadf"];
    const ROOF = ["#b4533a", "#8a5a44", "#64748b", "#a16207", "#9f3a2a", "#7f1d1d"];
    const step = 17;
    for (let gx = -40; gx <= 40; gx++) {
      for (let gz = -40; gz <= 40; gz++) {
        if (gx % 5 === 0 || gz % 4 === 0) continue; // ซอย
        const x = gx * step + (r() - 0.5) * 4, z = gz * step + (r() - 0.5) * 4;
        if (Math.hypot(x, z * 1.15) > 720) continue;
        if (x > fx0 - 12 && x < fx1 + 12 && z > fz0 - 4 && z < fz1 + 12) continue;
        if (z > EDGE_Z - RIVER_W - 6 && z < EDGE_Z + 6) continue;
        if (z > MAIN_ROAD[0] - 6 && z < MAIN_ROAD[1] + 6) continue;
        const k = r();
        if (k < 0.58) {
          const fl = 1 + Math.floor(r() * r() * 3);
          houses.push({ x, z, w: 7 + r() * 6, d: 7 + r() * 5, h: fl * 3.1, rh: 1.8 + r() * 1.5, c: Math.floor(r() * HOUSE.length), rc: Math.floor(r() * ROOF.length) });
        } else if (k < 0.9) {
          const n = 1 + Math.floor(r() * 3);
          for (let i = 0; i < n; i++) trees.push({ x: x + (r() - 0.5) * 10, z: z + (r() - 0.5) * 10, s: 0.8 + r() * 0.7, y: -1 });
        }
      }
    }
    // ต้นไม้ริมแม่น้ำฝั่งตรงข้าม
    for (let x = -700; x < 700; x += 7 + r() * 6) trees.push({ x, z: farZ - 8 - r() * 6, s: 1 + r() * 0.5, y: -1 });

    const trunkM = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.22, 0.32, 2.4, 5), new THREE.MeshLambertMaterial({ color: "#7a5230" }), trees.length);
    const leafM = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(2.6, 0), new THREE.MeshLambertMaterial({ color: "#ffffff" }), trees.length);
    const leafColors = ["#3f8f3a", "#4ea543", "#2f7a3b", "#5fae4b", "#3b8b52"];
    const o = new THREE.Object3D();
    trees.forEach((t, i) => {
      o.position.set(t.x, t.y + 1.2 * t.s, t.z);
      o.rotation.set(0, r() * 6, 0);
      o.scale.setScalar(t.s);
      o.updateMatrix();
      trunkM.setMatrixAt(i, o.matrix);
      o.position.set(t.x, t.y + 3.6 * t.s, t.z);
      o.scale.set(t.s, t.s * (0.9 + r() * 0.4), t.s);
      o.updateMatrix();
      leafM.setMatrixAt(i, o.matrix);
      leafM.setColorAt(i, new THREE.Color(leafColors[Math.floor(r() * leafColors.length)]));
    });
    trunkM.castShadow = leafM.castShadow = true;
    scene.add(trunkM, leafM);

    const bodyM = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshLambertMaterial({ color: "#ffffff" }), houses.length);
    const roofGeo = new THREE.ConeGeometry(Math.SQRT1_2, 1, 4);
    roofGeo.rotateY(Math.PI / 4);
    const roofM = new THREE.InstancedMesh(roofGeo, new THREE.MeshLambertMaterial({ color: "#ffffff" }), houses.length);
    houses.forEach((h, i) => {
      o.rotation.set(0, 0, 0);
      o.position.set(h.x, -1 + h.h / 2, h.z);
      o.scale.set(h.w, h.h, h.d);
      o.updateMatrix();
      bodyM.setMatrixAt(i, o.matrix);
      bodyM.setColorAt(i, new THREE.Color(HOUSE[h.c]));
      o.position.set(h.x, -1 + h.h + h.rh / 2, h.z);
      o.scale.set(h.w + 1, h.rh, h.d + 1);
      o.updateMatrix();
      roofM.setMatrixAt(i, o.matrix);
      roofM.setColorAt(i, new THREE.Color(ROOF[h.rc]));
    });
    bodyM.castShadow = roofM.castShadow = true;
    bodyM.receiveShadow = true;
    scene.add(bodyM, roofM);

    // ---- อาคารเรียน: ผนังโปร่ง + พื้นแต่ละชั้น (ระบายสีตามความแน่น)
    const plates = new Map<string, THREE.Mesh>();
    const walls = new Map<string, THREE.MeshLambertMaterial[]>();
    const pickables: THREE.Object3D[] = [];
    const winTex = windowTexture();
    const viewH = el.clientHeight;
    for (const b of BUILDINGS) {
      const [x0, y0, x1, y1] = b.rect;
      const w = x1 - x0, d = y1 - y0, h = b.floors * FLOOR_H;
      const cx = W((x0 + x1) / 2), cz = Z((y0 + y1) / 2);
      const mats: THREE.MeshLambertMaterial[] = [];
      const sides: [number, number, number, number][] = [
        [w, cx, Z(y0), Math.PI],
        [w, cx, Z(y1), 0],
        [d, W(x0), cz, -Math.PI / 2],
        [d, W(x1), cz, Math.PI / 2],
      ];
      for (const [len, x, z, ry] of sides) {
        const t = winTex.clone();
        t.needsUpdate = true;
        t.repeat.set(Math.max(1, Math.round(len / 4.5)), b.floors);
        const mat = new THREE.MeshLambertMaterial({ map: t, color: b.color, transparent: true, opacity: 0.6, side: THREE.DoubleSide, depthWrite: false });
        const p = new THREE.Mesh(new THREE.PlaneGeometry(len, h), mat);
        p.position.set(x, h / 2, z);
        p.rotation.y = ry;
        p.castShadow = true;
        p.userData.building = b.id;
        p.renderOrder = 2;
        mats.push(mat);
        pickables.push(p);
        scene.add(p);
      }
      const roofMat = new THREE.MeshLambertMaterial({ color: new THREE.Color(b.color).multiplyScalar(0.8), transparent: true, opacity: 0.6, depthWrite: false });
      const roof = new THREE.Mesh(new THREE.BoxGeometry(w + 1, 0.5, d + 1), roofMat);
      roof.position.set(cx, h + 0.25, cz);
      roof.userData.building = b.id;
      roof.castShadow = true;
      roof.renderOrder = 2;
      mats.push(roofMat);
      pickables.push(roof);
      scene.add(roof);
      walls.set(b.id, mats);
      for (let f = 1; f <= b.floors; f++) {
        const plate = box(w + 1.2, 0.45, d + 1.2, "#f1f5f9", { x: cx, y: (f - 1) * FLOOR_H, z: cz });
        plate.castShadow = false;
        plate.userData.building = b.id;
        pickables.push(plate);
        plates.set(`${b.id}-${f}`, plate);
        scene.add(plate);
      }
      const edges = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(w, h, d)), new THREE.LineBasicMaterial({ color: "#334155", transparent: true, opacity: 0.55 }));
      edges.position.set(cx, h / 2, cz);
      scene.add(edges);
      // ป้ายชื่อ: อาคาร 7 กับ 2 อยู่ติดกัน วางป้ายคนละปลายไม่ให้ทับ
      const t = b.id === "7" ? 0.22 : b.id === "2" ? 0.8 : 0.5;
      const lx = b.axis === "x" ? x0 + w * t : (x0 + x1) / 2;
      const ly = b.axis === "y" ? y0 + d * t : (y0 + y1) / 2;
      const isBld = /^\d$/.test(b.id);
      const l = makeLabel({
        badge: isBld ? b.id : "บ",
        badgeColor: new THREE.Color(b.color).multiplyScalar(0.75).getStyle(),
        text: isBld ? b.name.replace(/^อาคาร \d /, "") : "อาคารบริหาร",
        sub: `${b.floors} ชั้น`,
      });
      l.position.set(W(lx), h + 1.5, Z(ly));
      l.userData.prio = 2;
      sizeLabel(l, viewH);
      scene.add(l);
    }

    // ป้ายสถานที่: เหลือแค่ที่คนใช้หาทาง (ลด UI รก)
    for (const [spot, y, text] of [
      [SPOTS.field, 17, "ลานโดม · เสาธง"],
      [SPOTS.pier, 4, "ท่าเรือ"],
      [SPOTS.gate, 7.5, "ประตูหน้า"],
    ] as const) {
      const l = makeLabel({ text, size: 11, bg: "rgba(255,255,255,0.92)", color: "#000000" });
      l.position.set(W(spot.at[0]), y, Z(spot.at[1]));
      l.userData.prio = 1;
      sizeLabel(l, viewH);
      scene.add(l);
    }
    const river = makeLabel({ text: "แม่น้ำเจ้าพระยา", size: 12, color: "#0a2a8f", bg: "rgba(255,255,255,0.85)" });
    river.position.set(-60, 2, EDGE_Z - 60);
    river.userData.prio = 0;
    sizeLabel(river, viewH);
    scene.add(river);

    // ---- กล้องบินไปหา
    let fly: { p0: THREE.Vector3; p1: THREE.Vector3; t0: THREE.Vector3; t1: THREE.Vector3; start: number } | null = null;
    controls.addEventListener("start", () => (fly = null));
    const flyTo = (target: THREE.Vector3, dist = 120) => {
      dist *= back;
      const dir = camera.position.clone().sub(controls.target).normalize();
      if (dir.y < 0.45) dir.setY(0.45).normalize();
      fly = { p0: camera.position.clone(), p1: target.clone().add(dir.multiplyScalar(dist)), t0: controls.target.clone(), t1: target.clone(), start: performance.now() };
    };

    // ---- แตะอาคาร
    const ray = new THREE.Raycaster();
    let down: [number, number] | null = null;
    // ล้อเมาส์บนแผนที่ยังเลื่อนหน้าเว็บได้ จนกว่าจะคลิกแผนที่ก่อน
    controls.enableZoom = false;
    const onLeave = () => (controls.enableZoom = false);
    renderer.domElement.addEventListener("pointerleave", onLeave);
    const onDown = (e: PointerEvent) => {
      controls.enableZoom = true;
      down = [e.clientX, e.clientY];
    };
    const onUp = (e: PointerEvent) => {
      if (!down || Math.hypot(e.clientX - down[0], e.clientY - down[1]) > 6) return;
      const rect = renderer.domElement.getBoundingClientRect();
      ray.setFromCamera(new THREE.Vector2(((e.clientX - rect.left) / rect.width) * 2 - 1, -((e.clientY - rect.top) / rect.height) * 2 + 1), camera);
      const hit = ray.intersectObjects(pickables, false)[0];
      pickRef.current((hit?.object.userData.building as string | undefined) ?? null);
    };
    renderer.domElement.addEventListener("pointerdown", onDown);
    renderer.domElement.addEventListener("pointerup", onUp);

    // ---- ป้ายทับกัน: ซ่อนป้ายที่สำคัญน้อยกว่า
    const proj = new THREE.Vector3();
    const declutter = () => {
      const W_ = el.clientWidth, H_ = el.clientHeight;
      const items: { s: THREE.Sprite; prio: number }[] = [];
      scene.traverse((o) => {
        if ((o as THREE.Sprite).isSprite && o.userData.prio !== undefined && o.parent?.visible !== false) items.push({ s: o as THREE.Sprite, prio: o.userData.prio });
      });
      items.sort((a, b) => b.prio - a.prio);
      const taken: [number, number, number, number][] = [];
      for (const { s } of items) {
        s.getWorldPosition(proj).project(camera);
        if (proj.z > 1) {
          s.visible = false;
          continue;
        }
        const [w, h] = s.userData.px as [number, number];
        const x = ((proj.x + 1) / 2) * W_ - s.center.x * w;
        const y = ((1 - proj.y) / 2) * H_ - (1 - s.center.y) * h;
        const r: [number, number, number, number] = [x + 2, y + 2, x + w - 2, y + h - 2];
        const hit = taken.some((q) => r[0] < q[2] && r[2] > q[0] && r[1] < q[3] && r[3] > q[1]);
        s.visible = !hit;
        if (!hit) taken.push(r);
      }
    };

    let raf = 0;
    let frame = 0;
    let last = performance.now();
    const loop = (t: number) => {
      if (frame++ % 5 === 0) declutter();
      const dt = Math.min(0.1, (t - last) / 1000);
      last = t;
      if (fly) {
        const u = Math.min(1, (t - fly.start) / 900);
        const e = u * u * (3 - 2 * u);
        camera.position.lerpVectors(fly.p0, fly.p1, e);
        controls.target.lerpVectors(fly.t0, fly.t1, e);
        if (u >= 1) fly = null;
      }
      controls.update();
      for (const f of ticks) f(t, dt);
      renderer.render(scene, camera);
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);

    core.current = { scene, camera, controls, sun, hemi, viewH, plates, walls, ticks, flyTo, back };

    const ro = new ResizeObserver(() => {
      camera.aspect = el.clientWidth / el.clientHeight;
      camera.updateProjectionMatrix();
      renderer.setSize(el.clientWidth, el.clientHeight);
      if (core.current) core.current.viewH = el.clientHeight;
      scene.traverse((x) => {
        if ((x as THREE.Sprite).isSprite && x.userData.px) sizeLabel(x as THREE.Sprite, el.clientHeight);
      });
    });
    ro.observe(el);

    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      controls.dispose();
      renderer.domElement.removeEventListener("pointerdown", onDown);
      renderer.domElement.removeEventListener("pointerup", onUp);
      renderer.domElement.removeEventListener("pointerleave", onLeave);
      disposeGroup(scene);
      winTex.dispose();
      renderer.dispose();
      el.removeChild(renderer.domElement);
      core.current = null;
    };
  }, []);

  /* ---------------- ความแน่น: ทางเดิน, พื้นแต่ละชั้น, คนเดิน, หมุดจุดแน่น ---------------- */
  useEffect(() => {
    const c = core.current;
    if (!c) return;
    const group = new THREE.Group();

    for (const [key, plate] of c.plates) {
      const fl = floors.get(key);
      (plate.material as THREE.MeshLambertMaterial).color.set(fl && fl.level >= 1 ? LEVELS[fl.level].color : "#f1f5f9");
    }

    for (const l of loads) {
      if (l.edge.kind === "corridor" && l.level < 2) continue;
      const a = v3(l.edge.a), b = v3(l.edge.b);
      const col = LEVELS[l.level].color;
      if (l.edge.kind === "stair") group.add(bar(a, b, 1.3, 1.3, col, 0.95));
      else if (l.edge.kind === "corridor") group.add(bar(a.setY(a.y + 0.2), b.setY(b.y + 0.2), 1.1, 0.4, col, 0.95));
      else group.add(bar(a.setY(0.14), b.setY(0.14), Math.min(5, Math.max(1.6, l.edge.width * 0.7)), 0.12, col, 0.9));
    }

    if (myPath && myPath.length > 1) {
      const pts = myPath.map((id) => v3(id).add(new THREE.Vector3(0, 1.4, 0)));
      const tube = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, false, "catmullrom", 0.05), Math.max(8, pts.length * 6), 0.6, 6);
      group.add(new THREE.Mesh(tube, new THREE.MeshBasicMaterial({ color: "#1d4ed8", transparent: true, opacity: 0.85 })));
    }

    // หมุดจุดที่แน่นที่สุด
    const rings: THREE.Mesh[] = [];
    for (const p of pins) {
      const mid = v3(p.a).add(v3(p.b)).multiplyScalar(0.5);
      const top = mid.clone().setY(mid.y + 8 + (p.n - 1) * 6);
      const stick = new THREE.Line(new THREE.BufferGeometry().setFromPoints([mid, top]), new THREE.LineBasicMaterial({ color: p.color, depthTest: false }));
      stick.renderOrder = 19;
      group.add(stick);
      const ring = new THREE.Mesh(new THREE.RingGeometry(1.2, 2, 24), new THREE.MeshBasicMaterial({ color: p.color, transparent: true, depthTest: false, side: THREE.DoubleSide }));
      ring.rotation.x = -Math.PI / 2;
      ring.position.copy(mid).setY(mid.y + 0.3);
      ring.renderOrder = 19;
      rings.push(ring);
      group.add(ring);
      const l = makeLabel({ badge: String(p.n), badgeColor: p.color, text: p.text, size: 12, bg: "rgba(255,255,255,0.97)" });
      l.position.copy(top);
      l.renderOrder = 21;
      l.userData.prio = 6 - p.n;
      sizeLabel(l, c.viewH);
      group.add(l);
    }

    // คนเดิน: 1 จุด ≈ 5 คน
    type Walker = { pts: THREE.Vector3[]; cum: number[]; total: number; phase: number; mine: boolean };
    const walkers: Walker[] = [];
    const add = (f: Flow, isMine: boolean) => {
      if (f.path.nodes.length < 2) return;
      const pts = f.path.nodes.map((id) => v3(id).add(new THREE.Vector3(0, 0.9, 0)));
      const cum = [0];
      for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + pts[i].distanceTo(pts[i - 1]));
      const n = isMine ? Math.max(4, Math.ceil(f.people / 4)) : Math.ceil(f.people / 5);
      for (let k = 0; k < n; k++) walkers.push({ pts, cum, total: cum[cum.length - 1], phase: Math.random(), mine: isMine });
    };
    flows.forEach((f) => add(f, false));
    mine.forEach((f) => add(f, true));
    const dots = new THREE.InstancedMesh(new THREE.CapsuleGeometry(0.35, 0.7, 2, 6), new THREE.MeshBasicMaterial({ color: "#ffffff" }), Math.max(1, walkers.length));
    dots.count = walkers.length;
    walkers.forEach((w, i) => dots.setColorAt(i, new THREE.Color(w.mine ? "#1d4ed8" : "#1e293b")));
    group.add(dots);
    c.scene.add(group);

    const tmp = new THREE.Object3D();
    const tick = (t: number) => {
      walkers.forEach((w, i) => {
        const d = ((t / 9000 + w.phase) % 1) * w.total;
        let j = 1;
        while (j < w.cum.length - 1 && w.cum[j] < d) j++;
        const seg = w.cum[j] - w.cum[j - 1] || 1;
        tmp.position.lerpVectors(w.pts[j - 1], w.pts[j], (d - w.cum[j - 1]) / seg);
        tmp.scale.setScalar(w.mine ? 1.6 : 1);
        tmp.updateMatrix();
        dots.setMatrixAt(i, tmp.matrix);
      });
      dots.instanceMatrix.needsUpdate = true;
      const s = 1 + ((t / 900) % 1) * 1.6;
      for (const r of rings) {
        r.scale.setScalar(s);
        (r.material as THREE.MeshBasicMaterial).opacity = 1 - (s - 1) / 1.8;
      }
    };
    c.ticks.add(tick);

    return () => {
      c.ticks.delete(tick);
      c.scene.remove(group);
      disposeGroup(group);
    };
  }, [loads, floors, flows, mine, myPath, pins]);

  /* ---------------- หาห้อง: หมุด + เส้นทาง + กรอบชั้น ---------------- */
  useEffect(() => {
    const c = core.current;
    if (!c || !focus) return;
    const group = new THREE.Group();
    const at = v3(focus.node);
    const n = nodePos(focus.node);
    const b = BUILDINGS.find((x) => focus.node.startsWith(`${x.id}-`));
    if (b && n.floor >= 1) {
      const [x0, y0, x1, y1] = b.rect;
      const frame = new THREE.LineSegments(
        new THREE.EdgesGeometry(new THREE.BoxGeometry(x1 - x0 + 2, FLOOR_H, y1 - y0 + 2)),
        new THREE.LineBasicMaterial({ color: "#7c3aed", depthTest: false }),
      );
      frame.position.set(W((x0 + x1) / 2), (n.floor - 0.5) * FLOOR_H, Z((y0 + y1) / 2));
      frame.renderOrder = 18;
      group.add(frame);
    }
    if (focus.path.length > 1) {
      const pts = focus.path.map((id) => v3(id).add(new THREE.Vector3(0, 1.6, 0)));
      const tube = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, false, "catmullrom", 0.05), Math.max(8, pts.length * 6), 0.55, 6);
      group.add(new THREE.Mesh(tube, new THREE.MeshBasicMaterial({ color: "#7c3aed" })));
    }
    const top = at.clone().setY(at.y + 12);
    group.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints([at, top]), new THREE.LineBasicMaterial({ color: "#7c3aed", depthTest: false })));
    const l = makeLabel({ text: `📍 ${focus.label}`, size: 13, color: "#fff", bg: "rgba(109,40,217,0.95)" });
    l.position.copy(top);
    l.renderOrder = 22;
    l.userData.prio = 9;
    sizeLabel(l, c.viewH);
    group.add(l);
    c.scene.add(group);
    c.flyTo(at.clone().setY(at.y * 0.5), 120);
    return () => {
      c.scene.remove(group);
      disposeGroup(group);
    };
  }, [focus]);

  /* ---------------- แตะอาคาร: บอกทุกชั้น ---------------- */
  useEffect(() => {
    const c = core.current;
    if (!c) return;
    for (const [id, mats] of c.walls) for (const m of mats) m.setValues({ opacity: selected ? (id === selected ? 0.28 : 0.18) : 0.6 });
    const b = BUILDINGS.find((x) => x.id === selected);
    if (!b) return;
    const group = new THREE.Group();
    const [x0, y0, x1, y1] = b.rect;
    const rows = [];
    for (let f = b.floors; f >= 1; f--) {
      const fl = floors.get(`${b.id}-${f}`);
      const lv = fl?.level ?? 0;
      rows.push({ dot: fl ? LEVELS[lv].color : "#cbd5e1", text: `ชั้น ${f}`, sub: fl ? `${LEVELS[lv].label} · ${fl.worst}` : "ไม่มีคนเดินผ่าน" });
    }
    const panel = makePanel(b.name.replace("อาคาร ", "อ."), rows);
    // วางแผงไว้เหนือหลังคา (ไม่ล้นจอมือถือ)
    panel.center.set(0.5, 0);
    panel.position.set(W((x0 + x1) / 2), b.floors * FLOOR_H + 3, Z((y0 + y1) / 2));
    panel.userData.prio = 10;
    sizeLabel(panel, c.viewH);
    group.add(panel);
    c.scene.add(group);
    return () => {
      c.scene.remove(group);
      disposeGroup(group);
    };
  }, [selected, floors]);

  useEffect(() => {
    const c = core.current;
    const b = BUILDINGS.find((x) => x.id === selected);
    if (!c || !b) return;
    const [x0, y0, x1, y1] = b.rect;
    c.flyTo(new THREE.Vector3(W((x0 + x1) / 2), (b.floors * FLOOR_H) / 2, Z((y0 + y1) / 2)), 95);
  }, [selected]);

  /* ---------------- แดดตามเวลา + ฝน ---------------- */
  useEffect(() => {
    const c = core.current;
    if (!c) return;
    const h = minutes / 60;
    const a = Math.min(0.93, Math.max(0.07, (h - 6) / 12)) * Math.PI;
    // ตะวันออก = ฝั่งประตูหน้า (+z) · ตะวันตก = ฝั่งแม่น้ำ
    c.sun.position.set(60, 40 + Math.sin(a) * 260, Math.cos(a) * 320);
    const wet = (rain ?? 0) >= 50;
    const sky = new THREE.Color(wet ? SKY.rain : SKY.clear);
    (c.scene.background as THREE.Color).copy(sky);
    (c.scene.fog as THREE.Fog).color.copy(sky);
    c.sun.intensity = wet ? 0.55 : h < 8 || h > 16.5 ? 1.2 : 1.7;
    c.sun.color.set(h < 8 || h > 16.5 ? "#ffd9a8" : "#fff6e5");
    c.hemi.intensity = wet ? 1.25 : 1.5;
    if (!wet) return;

    const N = 1800;
    const pos = new Float32Array(N * 6);
    const seed = rng(11);
    const drops = Array.from({ length: N }, () => ({ x: seed() * 500 - 250, y: seed() * 140, z: seed() * 500 - 250, v: 70 + seed() * 30 }));
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    const lines = new THREE.LineSegments(geo, new THREE.LineBasicMaterial({ color: "#e2e8f0", transparent: true, opacity: 0.55 }));
    lines.frustumCulled = false;
    c.scene.add(lines);
    const tick = (_t: number, dt: number) => {
      drops.forEach((d, i) => {
        d.y -= d.v * dt;
        if (d.y < 0) d.y += 140;
        pos.set([d.x, d.y, d.z, d.x + 0.4, d.y + 2.4, d.z], i * 6);
      });
      geo.attributes.position.needsUpdate = true;
    };
    c.ticks.add(tick);
    return () => {
      c.ticks.delete(tick);
      c.scene.remove(lines);
      geo.dispose();
      lines.material.dispose();
    };
  }, [minutes, rain]);

  return <div ref={host} className="h-[440px] w-full touch-none overflow-hidden" />;
}
