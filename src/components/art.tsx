// ภาพประกอบของเว็บ: มาสคอต "น้องหมึก" (หยดหมึกมีแขนขา) + ของประจำวิชา + ลายพื้นหลัง — วาดเองทั้งหมดด้วย SVG
import type { CSSProperties, ReactNode } from "react";

const INK = "#000";
const BLUSH = "#FFA3B5";

export type Pose = "wave" | "hold" | "point" | "cheer" | "sit";
export type Gear = "umbrella" | "mask" | "glasses" | "phones" | "boat" | "pointer";

function hand(x: number, y: number, a: number) {
  // มือ 3 นิ้วแบบลายเส้น
  const d = (k: number, len: number) => `M${x} ${y}L${x + Math.cos(a + k) * len} ${y + Math.sin(a + k) * len}`;
  return <path d={`${d(-0.6, 9)}${d(0, 11)}${d(0.6, 9)}`} />;
}

const ARMS: Record<Pose, { l: string; r: string; lh: [number, number, number]; rh: [number, number, number] }> = {
  wave: { l: "M58 150C40 160 32 172 26 184", lh: [26, 184, 2.2], r: "M142 140C162 126 168 106 172 88", rh: [172, 88, -1.4] },
  hold: { l: "M58 150C40 160 32 172 26 184", lh: [26, 184, 2.2], r: "M142 146C162 142 172 128 176 114", rh: [176, 114, -1.2] },
  point: { l: "M58 150C40 160 32 172 26 184", lh: [26, 184, 2.2], r: "M142 140C164 136 180 130 196 124", rh: [196, 124, -0.35] },
  cheer: { l: "M58 140C40 126 34 106 28 88", lh: [28, 88, -1.9], r: "M142 140C162 126 168 106 172 88", rh: [172, 88, -1.2] },
  sit: { l: "M58 156C44 166 44 176 52 184", lh: [52, 184, 1.2], r: "M142 156C156 166 156 176 148 184", rh: [148, 184, 1.9] },
};

/** มาสคอตหยดหมึก: ตัวดำ ตาขาว แก้มชมพู แขนขาเส้นหมึก ถือของได้ */
export function Mascot({
  pose = "wave",
  gear = [],
  holding,
  className,
  mood = "smile",
}: {
  pose?: Pose;
  gear?: Gear[];
  holding?: ReactNode;
  className?: string;
  mood?: "smile" | "o" | "wow";
}) {
  const a = ARMS[pose];
  const has = (g: Gear) => gear.includes(g);
  const legs = pose === "sit" ? "M84 196C80 206 70 210 62 210M116 196C120 206 130 210 138 210" : "M86 196L84 222L72 222M114 196L116 222L128 222";
  return (
    <svg viewBox="0 0 240 230" className={className} aria-hidden>
      <g filter="url(#ink)">
        {has("umbrella") && (
          <g>
            <path d="M176 114L176 40" stroke={INK} strokeWidth={5} strokeLinecap="round" />
            <path d="M120 46C126 10 226 10 232 46C222 38 212 38 204 46C196 38 184 38 176 46C168 38 156 38 148 46C140 38 128 38 120 46Z" fill="#8EC5FF" stroke={INK} strokeWidth={5} strokeLinejoin="round" />
          </g>
        )}
        {has("pointer") && <path d="M176 114L226 40" stroke="#C47A3A" strokeWidth={6} strokeLinecap="round" />}
        {/* ตัว */}
        <path d="M100 24C72 72 50 96 50 136C50 172 74 198 100 198C126 198 150 172 150 136C150 96 128 72 100 24Z" fill={INK} />
        <g fill="none" stroke={INK} strokeWidth={6} strokeLinecap="round" strokeLinejoin="round">
          <path d={a.l} />
          <path d={a.r} />
          {hand(...a.lh)}
          {hand(...a.rh)}
          <path d={legs} />
        </g>
        {/* ตา */}
        {has("glasses") ? (
          <g>
            <circle cx="82" cy="128" r="16" fill="#fff" />
            <circle cx="118" cy="128" r="16" fill="#fff" />
            <path d="M98 126h4" stroke="#fff" strokeWidth={4} />
            <circle cx="85" cy="130" r="6" fill={INK} />
            <circle cx="121" cy="130" r="6" fill={INK} />
          </g>
        ) : (
          <g>
            <ellipse cx="83" cy="126" rx="12" ry="14" fill="#fff" />
            <ellipse cx="117" cy="126" rx="12" ry="14" fill="#fff" />
            <circle cx="86" cy="129" r="6" fill={INK} />
            <circle cx="120" cy="129" r="6" fill={INK} />
          </g>
        )}
        {/* แก้ม */}
        <ellipse cx="70" cy="154" rx="9" ry="5" fill={BLUSH} />
        <ellipse cx="130" cy="154" rx="9" ry="5" fill={BLUSH} />
        <path d="M64 157l4-6M70 158l4-6M124 157l4-6M130 158l4-6" stroke={BLUSH} strokeWidth={2} strokeLinecap="round" />
        {/* ปาก หรือ หน้ากากอนามัย */}
        {has("mask") ? (
          <g>
            <path d="M60 146C70 142 130 142 140 146L136 172C120 182 80 182 64 172Z" fill="#fff" stroke={INK} strokeWidth={3} />
            <path d="M74 156h52M76 165h48" stroke="#9BB8D3" strokeWidth={3} strokeLinecap="round" />
            <path d="M60 148L52 138M140 148L148 138" stroke="#fff" strokeWidth={3} strokeLinecap="round" />
          </g>
        ) : mood === "o" ? (
          <ellipse cx="100" cy="160" rx="6" ry="7" fill="#fff" />
        ) : (
          <path d={mood === "wow" ? "M88 156C92 168 108 168 112 156Z" : "M90 156C95 163 105 163 110 156"} fill={mood === "wow" ? "#fff" : "none"} stroke="#fff" strokeWidth={4} strokeLinecap="round" />
        )}
        {has("phones") && (
          <g>
            <path d="M54 120C50 52 150 52 146 120" fill="none" stroke="#fff" strokeWidth={6} strokeLinecap="round" />
            <rect x="42" y="108" width="18" height="32" rx="8" fill="#F28C7E" stroke="#fff" strokeWidth={3} />
            <rect x="140" y="108" width="18" height="32" rx="8" fill="#F28C7E" stroke="#fff" strokeWidth={3} />
          </g>
        )}
      </g>
      {holding && (
        <svg x={pose === "hold" ? 150 : 160} y={pose === "hold" ? 52 : 30} width="80" height="80" viewBox="0 0 100 100" overflow="visible">
          {holding}
        </svg>
      )}
    </svg>
  );
}

/* ------------------------------------------------------------------ */
/* ของประจำวิชา                                                         */
/* ------------------------------------------------------------------ */

export type SubjectKey =
  | "thai" | "math" | "sci" | "social" | "eng" | "pe" | "art" | "work" | "lang" | "flag" | "lunch" | "home" | "activity" | "other";

export const SUBJECT: Record<SubjectKey, { name: string; color: string }> = {
  thai: { name: "ภาษาไทย", color: "#FF9DB8" },
  math: { name: "คณิตศาสตร์", color: "#7DB3FF" },
  sci: { name: "วิทยาศาสตร์", color: "#7DDC8B" },
  social: { name: "สังคมศึกษา", color: "#FFC93C" },
  eng: { name: "ภาษาอังกฤษ", color: "#B9A2FF" },
  pe: { name: "สุขศึกษา พละ", color: "#FF9354" },
  art: { name: "ศิลปะ ดนตรี", color: "#FF7DC0" },
  work: { name: "การงาน เทคโน", color: "#C9E46B" },
  lang: { name: "ภาษาต่างประเทศ", color: "#7FE3DD" },
  flag: { name: "หน้าเสาธง", color: "#F28C7E" },
  lunch: { name: "พักกลางวัน", color: "#FFE3A3" },
  home: { name: "โฮมรูม", color: "#E6E1F5" },
  activity: { name: "กิจกรรม", color: "#F28C7E" },
  other: { name: "อื่น ๆ", color: "#E8E8E8" },
};

const BY_CODE: Record<string, SubjectKey> = { ท: "thai", ค: "math", ว: "sci", ส: "social", อ: "eng", พ: "pe", ศ: "art", ง: "work", จ: "lang", ญ: "lang", ฝ: "lang", ก: "activity", I: "other" };

export function subjectKey(slot: { type: string; code?: string | null; label?: string } | null, name = ""): SubjectKey {
  if (!slot) return "other";
  if (slot.type === "lunch") return "lunch";
  if (slot.type === "homeroom") return "home";
  if (/เสาธง/.test(name)) return "flag";
  if (slot.type === "activity") return /โฮมรูม|เช็คชื่อ|เช็กชื่อ/.test(name) ? "home" : "activity";
  if (slot.type === "class" && slot.code) return BY_CODE[slot.code[0]] ?? (/^IS/i.test(slot.code) ? "work" : "other");
  return subjectKeyFromName(name);
}

const s = { fill: "none", stroke: INK, strokeWidth: 5, strokeLinecap: "round" as const, strokeLinejoin: "round" as const };

/** ภาพของประจำวิชา (viewBox 0 0 100 100) */
export function SubjectArt({ k }: { k: SubjectKey }) {
  const c = SUBJECT[k].color;
  switch (k) {
    case "math":
      return (
        <g filter="url(#ink)">
          <path d="M14 86L14 22L78 86Z" {...s} fill={c} />
          <path d="M26 74V56L44 74Z" {...s} fill="#fff" strokeWidth={4} />
          <rect x="54" y="10" width="34" height="46" rx="6" {...s} fill="#fff" />
          <path d="M62 22h18M71 34v14M64 41h14" {...s} strokeWidth={4} />
        </g>
      );
    case "sci":
      return (
        <g filter="url(#ink)">
          <path d="M38 10h24M42 10v28L18 82C14 90 20 94 28 94H72C80 94 86 90 82 82L58 38V10" {...s} fill="#fff" />
          <path d="M28 70C40 64 58 76 74 68L82 84C84 90 80 92 72 92H28C20 92 16 88 20 82Z" {...s} fill={c} strokeWidth={4} />
          <circle cx="46" cy="80" r="4" fill="#fff" />
          <circle cx="60" cy="56" r="3.5" {...s} strokeWidth={3} />
        </g>
      );
    case "thai":
      return (
        <g filter="url(#ink)">
          <path d="M50 24C38 14 22 14 10 18V84C22 80 38 80 50 90C62 80 78 80 90 84V18C78 14 62 14 50 24Z" {...s} fill="#fff" />
          <path d="M50 24V90" {...s} />
          <path d="M18 36c8-2 16-2 24 2M18 50c8-2 16-2 24 2M58 38c8-4 16-4 24-2" {...s} strokeWidth={3.5} stroke={c} />
          <text x="67" y="66" fontSize="22" fontWeight="700" textAnchor="middle" fill={INK}>ก</text>
        </g>
      );
    case "eng":
      return (
        <g filter="url(#ink)">
          <path d="M10 18H90V68H46L26 88V68H10Z" {...s} fill={c} />
          <text x="50" y="54" fontSize="28" fontWeight="800" textAnchor="middle" fill={INK} fontFamily="sans-serif">ABC</text>
        </g>
      );
    case "social":
      return (
        <g filter="url(#ink)">
          <circle cx="50" cy="48" r="36" {...s} fill="#8EC5FF" />
          <path d="M26 30C36 30 38 40 46 40S50 54 40 58 30 70 30 74M60 16C58 26 66 30 72 28S84 42 76 50 66 66 70 80" {...s} fill={c} strokeWidth={4} />
          <path d="M50 84V96M34 96H66" {...s} />
        </g>
      );
    case "pe":
      return (
        <g filter="url(#ink)">
          <circle cx="50" cy="50" r="38" {...s} fill={c} />
          <path d="M14 42C38 50 62 50 86 42M14 58C38 66 62 66 86 58M50 12C40 36 40 64 50 88" {...s} strokeWidth={4} />
        </g>
      );
    case "art":
      return (
        <g filter="url(#ink)">
          <path d="M50 10C24 10 8 30 8 52C8 76 30 92 52 90C62 89 62 80 58 74C54 68 58 62 66 62H80C88 62 92 56 92 48C92 26 74 10 50 10Z" {...s} fill="#fff" />
          <circle cx="30" cy="40" r="7" fill="#E5432F" />
          <circle cx="50" cy="28" r="7" fill="#F4B400" />
          <circle cx="72" cy="36" r="7" fill="#2FB36D" />
          <circle cx="28" cy="64" r="7" fill="#3B82F6" />
        </g>
      );
    case "work":
      return (
        <g filter="url(#ink)">
          <rect x="10" y="18" width="80" height="52" rx="6" {...s} fill="#fff" />
          <rect x="18" y="26" width="64" height="36" rx="3" fill={c} />
          <path d="M40 70L36 86H64L60 70M28 88H72" {...s} />
          <path d="M34 44l8-8M34 44l8 8M66 44l-8-8M66 44l-8 8" {...s} strokeWidth={4} />
        </g>
      );
    case "lang":
      return (
        <g filter="url(#ink)">
          <path d="M8 14H64V52H32L18 66V52H8Z" {...s} fill={c} />
          <path d="M36 40H92V78H82V92L68 78H36Z" {...s} fill="#fff" />
          <text x="64" y="68" fontSize="22" fontWeight="700" textAnchor="middle" fill={INK}>文</text>
        </g>
      );
    case "flag":
      return (
        <g filter="url(#ink)">
          <path d="M22 96V8" {...s} strokeWidth={6} />
          <rect x="22" y="10" width="62" height="42" {...s} fill="#fff" />
          <rect x="24" y="12" width="58" height="7" fill="#E5432F" />
          <rect x="24" y="43" width="58" height="7" fill="#E5432F" />
          <rect x="24" y="24" width="58" height="14" fill="#2B3A8F" />
        </g>
      );
    case "lunch":
      return (
        <g filter="url(#ink)">
          <path d="M8 48H92C92 74 74 90 50 90S8 74 8 48Z" {...s} fill={c} />
          <path d="M22 46C22 30 36 30 36 22M44 46C44 30 58 30 58 22M66 46C66 30 80 30 80 22" {...s} strokeWidth={4} />
          <path d="M70 10L90 34M78 8L94 28" {...s} strokeWidth={4} />
        </g>
      );
    case "home":
      return (
        <g filter="url(#ink)">
          <path d="M12 48L50 14L88 48V90H12Z" {...s} fill="#fff" />
          <path d="M50 78C34 66 30 56 38 50S50 54 50 58C50 54 54 44 62 50S66 66 50 78Z" {...s} fill="#E5432F" strokeWidth={3.5} />
        </g>
      );
    case "activity":
      return (
        <g filter="url(#ink)">
          <path d="M50 8L61 36L92 38L68 57L76 88L50 71L24 88L32 57L8 38L39 36Z" {...s} fill={c} />
        </g>
      );
    default:
      return (
        <g filter="url(#ink)">
          <rect x="18" y="12" width="64" height="80" rx="6" {...s} fill="#fff" />
          <rect x="36" y="6" width="28" height="14" rx="4" {...s} fill={c} strokeWidth={4} />
          <path d="M30 40h40M30 56h40M30 72h24" {...s} strokeWidth={4} />
        </g>
      );
  }
}

/** ลายพื้นหลังทั้งเว็บ: ดูเดิลจิ๋ว (ดาว วงขด หยดหมึกมีตา) จาง ๆ */
export function Backdrop() {
  return (
    <svg className="pointer-events-none fixed inset-0 -z-10 h-full w-full" aria-hidden>
      <defs>
        <pattern id="doodles" width="180" height="180" patternUnits="userSpaceOnUse" patternTransform="rotate(-8)">
          <g fill="none" stroke="#000" strokeWidth="2" strokeLinecap="round" opacity="0.09">
            <path d="M20 30l4 9 10 1-8 6 3 10-9-6-9 6 3-10-8-6 10-1z" />
            <path d="M80 20c10 0 10 12 20 12s10-12 20-12 10 12 20 12" />
            <circle cx="150" cy="80" r="9" />
            <path d="M40 110v16M32 118h16" />
            <path d="M100 150c-8-14-2-26 8-30 10 4 16 16 8 30z" fill="#000" />
            <path d="M70 70c6-8 18-8 24 0" />
            <path d="M150 140l10 10M160 140l-10 10" />
          </g>
          <g opacity="0.09">
            <circle cx="104" cy="139" r="2.2" fill="#fff" />
            <circle cx="112" cy="139" r="2.2" fill="#fff" />
          </g>
        </pattern>
      </defs>
      <rect width="100%" height="100%" fill="url(#doodles)" />
    </svg>
  );
}

/** เส้นคอนทัวร์ (แบบแผนที่ภูมิประเทศ) ใช้ตกแต่งในการ์ด */
export function Topo({ color = "#000", opacity = 0.12 }: { color?: string; opacity?: number }) {
  return (
    <svg className="pointer-events-none absolute inset-0 h-full w-full" preserveAspectRatio="xMidYMid slice" viewBox="0 0 300 200" aria-hidden>
      <g fill="none" stroke={color} strokeWidth="1.4" opacity={opacity}>
        {Array.from({ length: 9 }, (_, i) => (
          <path key={i} d={`M-10 ${30 + i * 22}C40 ${10 + i * 22} 80 ${60 + i * 20} 140 ${36 + i * 22}S240 ${8 + i * 24} 320 ${40 + i * 20}`} />
        ))}
        <ellipse cx="236" cy="40" rx="30" ry="18" />
        <ellipse cx="236" cy="40" rx="16" ry="9" />
      </g>
    </svg>
  );
}

/** การ์ดสไตล์เว็บ: ขอบหมึกหนา + เงาทึบเยื้อง + ลายคอนทัวร์จาง ๆ */
export function Card({
  children,
  color = "#fff",
  className = "",
  topo = false,
  style,
}: {
  children: ReactNode;
  color?: string;
  className?: string;
  topo?: boolean;
  style?: CSSProperties;
}) {
  return (
    <div className={`relative overflow-hidden rounded-[28px] border-[3px] border-black shadow-[5px_5px_0_#000] ${className}`} style={{ background: color, ...style }}>
      {topo && <Topo />}
      {children}
    </div>
  );
}

/** เรือข้ามฟาก (viewBox 0 0 100 100) */
export function FerryArt({ color = "#fff" }: { color?: string }) {
  return (
    <g filter="url(#ink)">
      <path d="M30 34V14L50 20L30 26" {...s} fill="#E5432F" strokeWidth={4} />
      <rect x="28" y="34" width="44" height="22" rx="4" {...s} fill="#fff" />
      <path d="M38 42h6M52 42h6" {...s} strokeWidth={5} stroke="#3B82F6" />
      <path d="M8 56H92L80 76H20Z" {...s} fill={color} />
      <path d="M4 86C14 80 22 92 32 86S50 80 60 86 78 92 96 84" {...s} stroke="#1238C9" strokeWidth={4} />
    </g>
  );
}

/** ภาพครู: มาสคอตใส่แว่นถือไม้ชี้ */
export function TeacherArt({ className }: { className?: string }) {
  return <Mascot pose="hold" gear={["glasses", "pointer"]} className={className} />;
}

/** เดาวิชาจากชื่อ (ใช้เมื่อไม่มีรหัสวิชา) */
export function subjectKeyFromName(name: string): SubjectKey {
  const rules: [RegExp, SubjectKey][] = [
    [/เสาธง/, "flag"],
    [/พัก/, "lunch"],
    [/โฮมรูม|ที่ปรึกษา|เช็คชื่อ/, "home"],
    [/คณิต/, "math"],
    [/วิทย|ฟิสิกส์|เคมี|ชีว/, "sci"],
    [/ไทย/, "thai"],
    [/สังคม|ประวัติ/, "social"],
    [/อังกฤษ/, "eng"],
    [/สุขศึกษา|พลศึกษา|พละ/, "pe"],
    [/ศิลป|ดนตรี|นาฏ/, "art"],
    [/การงาน|เทคโน|คอม/, "work"],
    [/จีน|ญี่ปุ่น|ฝรั่งเศส|ต่างประเทศ/, "lang"],
    [/แนะแนว|ลูกเสือ|กิจกรรม|ชุมนุม/, "activity"],
  ];
  return rules.find(([re]) => re.test(name))?.[1] ?? "other";
}
