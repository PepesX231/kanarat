"use client";

import { useEffect, useRef } from "react";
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
  nodePos,
  type EdgeLoad,
  type Flow,
  type NodeId,
} from "@/lib/campus";

type Props = { loads: EdgeLoad[]; flows: Flow[]; mine: Flow[]; myPath?: NodeId[] };

const CX = (SITE[0] + SITE[2]) / 2;
const CY = (SITE[1] + SITE[3]) / 2;

function heightOf(floor: number) {
  return floor <= 0 ? 0.25 : (floor - 1) * FLOOR_H + 0.35;
}
function v3(id: NodeId) {
  const n = nodePos(id);
  return new THREE.Vector3(n.x - CX, heightOf(n.floor), n.y - CY);
}

function label(text: string, size = 30, color = "#0f172a") {
  const c = document.createElement("canvas");
  const g = c.getContext("2d")!;
  g.font = `bold ${size}px "Noto Sans Thai", sans-serif`;
  const w = Math.ceil(g.measureText(text).width) + 24;
  c.width = w;
  c.height = size + 20;
  g.font = `bold ${size}px "Noto Sans Thai", sans-serif`;
  g.fillStyle = "rgba(255,255,255,0.88)";
  g.beginPath();
  g.roundRect(0, 0, w, c.height, 12);
  g.fill();
  g.fillStyle = color;
  g.textBaseline = "middle";
  g.fillText(text, 12, c.height / 2 + 1);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, depthTest: false, transparent: true }));
  const k = 0.2;
  s.scale.set(w * k, c.height * k, 1);
  s.renderOrder = 10;
  return s;
}

function flatBox(rect: [number, number, number, number], y: number, h: number, color: string, opacity = 1) {
  const [x0, y0, x1, y1] = rect;
  const m = new THREE.Mesh(
    new THREE.BoxGeometry(x1 - x0, h, y1 - y0),
    new THREE.MeshLambertMaterial({ color, transparent: opacity < 1, opacity }),
  );
  m.position.set((x0 + x1) / 2 - CX, y + h / 2, (y0 + y1) / 2 - CY);
  return m;
}

/** แท่งเชื่อมจุด a→b (ใช้วาดทางเดิน/บันไดเป็นสีตามความแน่น) */
function bar(a: THREE.Vector3, b: THREE.Vector3, thick: number, color: string, opacity = 1) {
  const len = a.distanceTo(b);
  const geo = new THREE.BoxGeometry(thick, Math.min(thick, 0.6), Math.max(len, 0.1));
  const mat = new THREE.MeshBasicMaterial({ color, transparent: opacity < 1, opacity });
  const m = new THREE.Mesh(geo, mat);
  m.position.copy(a).add(b).multiplyScalar(0.5);
  m.lookAt(b);
  return m;
}

export default function Campus3D({ loads, flows, mine, myPath }: Props) {
  const host = useRef<HTMLDivElement>(null);
  const dyn = useRef<{ group: THREE.Group; tick?: (t: number) => void } | null>(null);
  const sceneRef = useRef<THREE.Scene | null>(null);

  // ฉากคงที่: พื้น แม่น้ำ อาคาร
  useEffect(() => {
    const el = host.current!;
    const renderer = new THREE.WebGLRenderer({ antialias: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setSize(el.clientWidth, el.clientHeight);
    el.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color("#dbeafe");
    sceneRef.current = scene;
    const camera = new THREE.PerspectiveCamera(45, el.clientWidth / el.clientHeight, 1, 2000);
    // จอแคบ (มือถือ) ถอยกล้องออกให้เห็นทั้งโรงเรียน
    const back = el.clientWidth / el.clientHeight < 1.2 ? 1.35 : 1;
    camera.position.set(95 * back, 170 * back, 210 * back);
    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.maxPolarAngle = Math.PI / 2.15;
    controls.minDistance = 40;
    controls.maxDistance = 520;
    controls.target.set(0, 0, 10);

    scene.add(new THREE.HemisphereLight("#ffffff", "#94a3b8", 1.6));
    const sun = new THREE.DirectionalLight("#ffffff", 1.4);
    sun.position.set(-80, 200, 120);
    scene.add(sun);

    // พื้นโรงเรียน + แม่น้ำ + ถนน + สนาม
    scene.add(flatBox([SITE[0] - 30, SITE[1], SITE[2] + 30, SITE[3] + 40], -0.6, 0.6, "#cfe8c8"));
    scene.add(flatBox([SITE[0] - 80, RIVER_EDGE_Y - 90, SITE[2] + 80, RIVER_EDGE_Y], -1.2, 0.6, "#4fb3e8"));
    const riverLabel = label("แม่น้ำเจ้าพระยา (ทิศตะวันตก)", 34, "#075985");
    riverLabel.position.set(-40, 4, RIVER_EDGE_Y - 35 - CY);
    scene.add(riverLabel);
    scene.add(flatBox(ROAD, 0, 0.12, "#475569"));
    scene.add(flatBox(SPOTS.field.rect, 0, 0.15, "#4ade80"));
    scene.add(flatBox(SPOTS.canteenA.rect, 0, 4, "#d8b4fe"));
    scene.add(flatBox(SPOTS.canteenB.rect, 0, 4, "#d8b4fe"));
    scene.add(flatBox(SPOTS.sala.rect, 0, 4, "#dc2626"));
    // ท่าเรือ
    const [px, py] = SPOTS.pier.at;
    scene.add(flatBox([px - 6, py - 14, px + 6, py + 2], -0.3, 0.8, "#78350f"));

    for (const [k, spot] of [["canteenA", SPOTS.canteenA], ["field", SPOTS.field], ["pier", SPOTS.pier], ["gate", SPOTS.gate]] as const) {
      const l = label(spot.name, 26, "#334155");
      l.position.set(spot.at[0] - CX, k === "field" ? 3 : 8, spot.at[1] - CY);
      scene.add(l);
    }

    for (const b of BUILDINGS) {
      const h = b.floors * FLOOR_H;
      const box = flatBox(b.rect, 0, h, b.color, 0.42);
      box.renderOrder = 1;
      (box.material as THREE.Material).depthWrite = false;
      scene.add(box);
      const edges = new THREE.LineSegments(new THREE.EdgesGeometry(box.geometry), new THREE.LineBasicMaterial({ color: "#334155" }));
      edges.position.copy(box.position);
      scene.add(edges);
      // เส้นแบ่งชั้น
      const [x0, y0, x1, y1] = b.rect;
      for (let f = 1; f < b.floors; f++) {
        const y = f * FLOOR_H;
        const pts = [
          [x0, y0], [x1, y0], [x1, y0], [x1, y1], [x1, y1], [x0, y1], [x0, y1], [x0, y0],
        ].map(([x, z]) => new THREE.Vector3(x - CX, y, z - CY));
        scene.add(new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(pts), new THREE.LineBasicMaterial({ color: "#64748b", transparent: true, opacity: 0.5 })));
      }
      const l = label(b.name.replace("อาคาร ", "อ."), 28);
      l.position.set((x0 + x1) / 2 - CX, h + 5, (y0 + y1) / 2 - CY);
      scene.add(l);
    }

    // โครงทางเดินจาง ๆ ไว้ดูทิศทาง
    for (const e of GRAPH.edges) {
      if (e.kind === "corridor") continue;
      scene.add(bar(v3(e.a), v3(e.b), e.kind === "stair" ? 0.5 : 0.9, "#94a3b8", 0.35));
    }

    let raf = 0;
    const loop = (t: number) => {
      controls.update();
      dyn.current?.tick?.(t);
      renderer.render(scene, camera);
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);

    const onResize = () => {
      camera.aspect = el.clientWidth / el.clientHeight;
      camera.updateProjectionMatrix();
      renderer.setSize(el.clientWidth, el.clientHeight);
    };
    const ro = new ResizeObserver(onResize);
    ro.observe(el);

    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      controls.dispose();
      scene.traverse((o) => {
        const m = o as THREE.Mesh;
        m.geometry?.dispose?.();
        const mat = m.material as THREE.Material | THREE.Material[] | undefined;
        (Array.isArray(mat) ? mat : mat ? [mat] : []).forEach((x) => {
          (x as THREE.SpriteMaterial).map?.dispose();
          x.dispose();
        });
      });
      renderer.dispose();
      el.removeChild(renderer.domElement);
      sceneRef.current = null;
      dyn.current = null;
    };
  }, []);

  // ส่วนที่เปลี่ยนตามช่วงเวลา: สีทางเดิน + จุดคนเดิน
  useEffect(() => {
    const scene = sceneRef.current;
    if (!scene) return;
    const group = new THREE.Group();

    for (const l of loads) {
      if (l.level === 0 && l.edge.kind === "corridor") continue;
      const thick = l.edge.kind === "stair" ? 1.4 : l.edge.kind === "corridor" ? 1.1 : Math.min(3.5, 1 + l.edge.width * 0.35);
      const m = bar(v3(l.edge.a), v3(l.edge.b), thick, LEVELS[l.level].color, 0.95);
      m.position.y += 0.15;
      group.add(m);
    }

    // เส้นทางของห้องเรา
    if (myPath && myPath.length > 1) {
      const pts = myPath.map((id) => v3(id).add(new THREE.Vector3(0, 1.2, 0)));
      const tube = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, false, "catmullrom", 0.05), Math.max(8, pts.length * 6), 0.7, 6);
      group.add(new THREE.Mesh(tube, new THREE.MeshBasicMaterial({ color: "#1d4ed8" })));
    }

    // จุดคนเดิน: 1 จุด ≈ 5 คน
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

    const dots = new THREE.InstancedMesh(new THREE.SphereGeometry(0.55, 6, 4), new THREE.MeshBasicMaterial({ color: "#ffffff" }), Math.max(1, walkers.length));
    dots.count = walkers.length;
    walkers.forEach((w, i) => dots.setColorAt(i, new THREE.Color(w.mine ? "#1d4ed8" : "#0f172a")));
    group.add(dots);
    scene.add(group);

    const tmp = new THREE.Object3D();
    const pos = new THREE.Vector3();
    dyn.current = {
      group,
      tick: (t: number) => {
        walkers.forEach((w, i) => {
          const d = (((t / 9000 + w.phase) % 1) * w.total);
          let j = 1;
          while (j < w.cum.length - 1 && w.cum[j] < d) j++;
          const seg = w.cum[j] - w.cum[j - 1] || 1;
          pos.lerpVectors(w.pts[j - 1], w.pts[j], (d - w.cum[j - 1]) / seg);
          tmp.position.copy(pos);
          tmp.scale.setScalar(w.mine ? 1.5 : 1);
          tmp.updateMatrix();
          dots.setMatrixAt(i, tmp.matrix);
        });
        dots.instanceMatrix.needsUpdate = true;
      },
    };

    return () => {
      scene.remove(group);
      group.traverse((o) => {
        const m = o as THREE.Mesh;
        m.geometry?.dispose?.();
        (m.material as THREE.Material | undefined)?.dispose?.();
      });
      if (dyn.current?.group === group) dyn.current = null;
    };
  }, [loads, flows, mine, myPath]);

  return <div ref={host} className="h-[380px] w-full touch-none overflow-hidden rounded-2xl" />;
}
