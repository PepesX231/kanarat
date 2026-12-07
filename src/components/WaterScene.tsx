"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { CORAL, Doodle } from "./ink";

type Bubble = { x: number; y: number; r: number; v: number; ph: number };
type Mote = { x: number; y: number; r: number; v: number };

/**
 * ฉากใต้น้ำ: แสงลอดผิวน้ำ ฟองอากาศลอยขึ้น ตะกอนลอยช้า ๆ และนักเรียนใส่หูฟังลอยอยู่กลางน้ำ
 * level() คืนความดังเพลง 0–1 เพื่อให้ฟองและตัวละครขยับตามเพลง
 */
export default function WaterScene({
  level,
  children,
  className = "",
  side = false,
}: {
  level?: () => number;
  children?: ReactNode;
  className?: string;
  /** วางตัวละครชิดซ้าย (หน้าเพลง มีเมนูอยู่ฝั่งขวาแบบหน้าเมนูเกม) */
  side?: boolean;
}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const body = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const cv = canvas.current!;
    const g = cv.getContext("2d")!;
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let w = 0;
    let h = 0;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const resize = () => {
      w = cv.clientWidth;
      h = cv.clientHeight;
      cv.width = w * dpr;
      cv.height = h * dpr;
      g.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(cv);

    const bubbles: Bubble[] = [];
    const motes: Mote[] = Array.from({ length: 46 }, () => ({ x: Math.random(), y: Math.random(), r: 0.6 + Math.random() * 1.6, v: 0.002 + Math.random() * 0.006 }));
    let raf = 0;
    let last = performance.now();
    let smooth = 0;

    const draw = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const lv = level ? level() : 0;
      smooth += (lv - smooth) * 0.15;
      const t = now / 1000;

      g.clearRect(0, 0, w, h);

      // ลำแสงจากผิวน้ำ
      for (let i = 0; i < 4; i++) {
        const cx = w * (0.18 + i * 0.24) + Math.sin(t * 0.3 + i) * 18;
        const spread = 40 + i * 12;
        const grad = g.createLinearGradient(0, 0, 0, h * 0.85);
        grad.addColorStop(0, `rgba(255,255,255,${0.16 + 0.05 * Math.sin(t * 0.7 + i * 2)})`);
        grad.addColorStop(1, "rgba(255,255,255,0)");
        g.fillStyle = grad;
        g.beginPath();
        g.moveTo(cx - 14, 0);
        g.lineTo(cx + 14, 0);
        g.lineTo(cx + spread + 60, h * 0.85);
        g.lineTo(cx - spread + 30, h * 0.85);
        g.closePath();
        g.fill();
      }

      // ผิวน้ำด้านบน: เส้นหมึกขาวเป็นคลื่น
      g.strokeStyle = "rgba(255,255,255,0.85)";
      g.lineWidth = 2.5;
      g.lineCap = "round";
      g.beginPath();
      for (let x = 0; x <= w; x += 8) {
        const y = 16 + Math.sin(x / 34 + t * 1.4) * 4 + Math.sin(x / 13 - t * 2) * 1.5;
        if (x === 0) g.moveTo(x, y);
        else g.lineTo(x, y);
      }
      g.stroke();

      // ตะกอนลอย
      g.fillStyle = "rgba(255,255,255,0.45)";
      for (const m of motes) {
        m.y -= m.v * dt * 4;
        m.x += Math.sin(t * 0.5 + m.r * 9) * 0.0004;
        if (m.y < 0) m.y = 1;
        g.beginPath();
        g.arc(m.x * w, m.y * h, m.r, 0, Math.PI * 2);
        g.fill();
      }

      // ฟองอากาศ: เกิดจากหัวตัวละคร ยิ่งเพลงดังยิ่งเยอะ
      if (Math.random() < 0.04 + smooth * 0.5) {
        bubbles.push({ x: w * ((side ? 0.16 : 0.46) + Math.random() * 0.12), y: h * (side ? 0.22 : 0.36), r: 2 + Math.random() * (5 + smooth * 10), v: 30 + Math.random() * 40, ph: Math.random() * 6 });
      }
      if (Math.random() < 0.02) bubbles.push({ x: Math.random() * w, y: h + 10, r: 1.5 + Math.random() * 4, v: 25 + Math.random() * 30, ph: Math.random() * 6 });
      g.strokeStyle = "rgba(255,255,255,0.9)";
      g.lineWidth = 1.6;
      for (let i = bubbles.length - 1; i >= 0; i--) {
        const b = bubbles[i];
        b.y -= b.v * dt * (1 + smooth);
        b.x += Math.sin(t * 3 + b.ph) * 0.4;
        if (b.y < 22) {
          bubbles.splice(i, 1);
          continue;
        }
        g.beginPath();
        g.arc(b.x, b.y, b.r, 0, Math.PI * 2);
        g.stroke();
        if (b.r > 3.5) {
          g.beginPath();
          g.arc(b.x - b.r * 0.35, b.y - b.r * 0.35, b.r * 0.25, 0, Math.PI * 2);
          g.stroke();
        }
      }
      if (body.current) body.current.style.transform = `scale(${1 + smooth * 0.05})`;
      if (!still) raf = requestAnimationFrame(draw);
    };
    raf = requestAnimationFrame(draw);
    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
    };
  }, [level, side]);

  return (
    <div className={`relative isolate overflow-hidden bg-deep ${className}`} style={{ backgroundImage: "linear-gradient(#1238c9, #0a2a8f 45%, #051763)" }}>
      <canvas ref={canvas} className="absolute inset-0 -z-10 h-full w-full" aria-hidden />
      {/* ตัวละครจมลงช้า ๆ ลอยค้างกลางน้ำ (สูงตามกล่อง ไม่ไปทับข้อความ) */}
      <div className={`pointer-events-none absolute aspect-[200/230] ${side ? "-left-[6%] top-[7%] h-[50%]" : "left-1/2 top-[10%] h-[50%] -translate-x-1/2"}`}>
        <div className="sink h-full">
          <div className="drift relative h-full">
            <svg viewBox="0 0 100 100" className="absolute left-[8%] top-[6%] -z-10 w-[84%] -rotate-6 opacity-95" aria-hidden>
              <rect x="4" y="4" width="92" height="92" fill={CORAL} filter="url(#rough)" />
            </svg>
            <div ref={body} className="h-full origin-bottom">
              <Doodle hair="float" phones mouth="o" className="h-full w-full" />
            </div>
          </div>
        </div>
      </div>
      {children}
    </div>
  );
}
