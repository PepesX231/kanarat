// ไอคอนสไตล์ "ดินปั้นมันวาว": วาดเองด้วย SVG ไล่เฉด + ไฮไลต์ + เงา โทนเขียวมะนาว ดำ ขาว
// ใช้ชุดเดียวกันทั้งเว็บ (วิชา, ฝน, ฝุ่น, เรือ, ถ้วยรางวัล) ไม่ต้องโหลดรูป คมทุกขนาด
import { useId, type ReactNode } from "react";

export type ClayName =
  | "math" | "sci" | "thai" | "social" | "eng" | "pe" | "art" | "work" | "lang"
  | "flag" | "lunch" | "home" | "activity" | "other"
  | "sun" | "umbrella" | "mask" | "ferry" | "moon" | "trophy"
  | "bubble" | "key" | "heart" | "crown" | "star" | "ghost";

const LIME = ["#E3F39C", "#B5D45B", "#7E9C2A"];
const INK = ["#5A5A60", "#26262A", "#08080A"];
const WHITE = ["#FFFFFF", "#F3F5EC", "#C9D1BB"];
const SKY = ["#D6EEFF", "#8CCBF5", "#4E9BD4"];
const SUN = ["#FFF0A8", "#FFD54A", "#E8A317"];
const WOOD = ["#F6E7C1", "#E2C88E", "#B8975A"];

function Grad({ id, c }: { id: string; c: string[] }) {
  return (
    <linearGradient id={id} x1="0" y1="0" x2="0.35" y2="1">
      <stop offset="0" stopColor={c[0]} />
      <stop offset="0.45" stopColor={c[1]} />
      <stop offset="1" stopColor={c[2]} />
    </linearGradient>
  );
}

function sparkle(x: number, y: number, s: number) {
  return `M${x} ${y - s}Q${x} ${y} ${x + s} ${y}Q${x} ${y} ${x} ${y + s}Q${x} ${y} ${x - s} ${y}Q${x} ${y} ${x} ${y - s}Z`;
}

/** ไอคอนดินปั้น viewBox 0 0 120 120 */
export function Clay({ name, className }: { name: ClayName; className?: string }) {
  const p = useId().replace(/[^a-zA-Z0-9]/g, "");
  const L = `url(#${p}L)`;
  const K = `url(#${p}K)`;
  const W = `url(#${p}W)`;
  const Y = `url(#${p}Y)`;
  const D = `url(#${p}D)`;
  const blur = `url(#${p}b)`;
  const shine = (cx: number, cy: number, rx: number, ry: number, rot = -25) => (
    <ellipse cx={cx} cy={cy} rx={rx} ry={ry} fill="#fff" opacity="0.6" filter={blur} transform={`rotate(${rot} ${cx} ${cy})`} />
  );
  const shadow = (cx = 60, cy = 106, rx = 34) => <ellipse cx={cx} cy={cy} rx={rx} ry="5" fill="#000" opacity="0.14" filter={blur} />;

  const art: Record<ClayName, ReactNode> = {
    math: (
      <>
        {shadow()}
        <path d="M60 98A40 40 0 0 1 100 58V98Z" fill={K} />
        <path d="M100 66A32 32 0 0 0 68 98H100Z" fill="#141414" />
        <path d="M74 98a26 26 0 0 1 26-26" fill="none" stroke={LIME[0]} strokeWidth="2" strokeDasharray="2 4" />
        <path d="M16 100V22L82 100Z" fill={L} />
        <path d="M30 86V54L57 86Z" fill="#fff" opacity="0.9" />
        {[34, 46, 58, 70, 82].map((y) => (
          <rect key={y} x="16" y={y} width={y % 24 === 10 ? 9 : 6} height="3" rx="1.5" fill={LIME[2]} />
        ))}
        {shine(24, 46, 3, 14, 0)}
        <path d="M88 14h8v10h10v8H96v10h-8V32H78v-8h10Z" fill={K} />
      </>
    ),
    sci: (
      <>
        {shadow()}
        <path d="M48 14H72V40L96 86C99 94 94 100 86 100H34C26 100 21 94 24 86L48 40Z" fill={W} />
        <path d="M33 70H87L94 86C97 93 92 97 86 97H34C28 97 23 93 26 86Z" fill={L} />
        <rect x="44" y="10" width="32" height="9" rx="4.5" fill={K} />
        <circle cx="50" cy="84" r="5" fill="#fff" opacity="0.85" />
        <circle cx="66" cy="78" r="3" fill="#fff" opacity="0.7" />
        <circle cx="60" cy="56" r="4" fill={LIME[1]} />
        <circle cx="54" cy="46" r="2.5" fill={LIME[1]} />
        {shine(40, 62, 3, 16, 25)}
        <g transform="translate(94 26)">
          <ellipse rx="16" ry="6" fill="none" stroke={INK[1]} strokeWidth="3" />
          <ellipse rx="16" ry="6" fill="none" stroke={INK[1]} strokeWidth="3" transform="rotate(60)" />
          <ellipse rx="16" ry="6" fill="none" stroke={INK[1]} strokeWidth="3" transform="rotate(-60)" />
          <circle r="4.5" fill={L} />
        </g>
      </>
    ),
    thai: (
      <>
        {shadow(60, 104, 40)}
        <path d="M10 34C26 26 44 26 60 36V98C44 88 26 88 10 96Z" fill={L} />
        <path d="M110 34C94 26 76 26 60 36V98C76 88 94 88 110 96Z" fill={L} />
        <path d="M16 30C30 22 46 22 58 32V92C46 84 30 84 16 90Z" fill={W} />
        <path d="M104 30C90 22 74 22 62 32V92C74 84 90 84 104 90Z" fill={W} />
        {[42, 52, 62, 72].map((y) => (
          <path key={y} d={`M24 ${y}Q38 ${y - 5} 50 ${y + 2}`} stroke="#D3D9C6" strokeWidth="3" fill="none" strokeLinecap="round" />
        ))}
        <text x="83" y="70" fontSize="30" fontWeight="800" textAnchor="middle" fill={INK[1]} fontFamily="var(--font-display)">
          ก
        </text>
        <g transform="rotate(35 96 40)">
          <rect x="90" y="4" width="12" height="52" rx="6" fill={K} />
          <rect x="90" y="40" width="12" height="6" fill={LIME[1]} />
          <path d="M90 56H102L96 70Z" fill={D} />
        </g>
      </>
    ),
    social: (
      <>
        {shadow(60, 108, 28)}
        <path d="M60 90V100" stroke={INK[1]} strokeWidth="6" />
        <ellipse cx="60" cy="102" rx="24" ry="6" fill={K} />
        <path d="M22 50A38 38 0 0 0 98 50" fill="none" stroke={INK[1]} strokeWidth="5" strokeLinecap="round" transform="rotate(-20 60 50)" />
        <circle cx="60" cy="50" r="32" fill={W} />
        <path d="M44 28C52 26 58 32 54 38C50 44 58 48 52 56C46 62 36 56 34 48C32 40 36 30 44 28Z" fill={L} />
        <path d="M70 40C78 36 88 42 88 52C88 62 80 74 72 72C66 70 70 60 66 54C62 48 64 42 70 40Z" fill={L} />
        <path d="M58 70C62 68 66 72 64 76C62 80 56 78 58 70Z" fill={L} />
        {shine(46, 32, 8, 4)}
      </>
    ),
    eng: (
      <>
        {shadow(64, 108, 40)}
        <path d="M24 18H64C72 18 76 22 76 30V54C76 62 72 66 64 66H40L26 78V66H24C16 66 12 62 12 54V30C12 22 16 18 24 18Z" fill={L} />
        <text x="44" y="54" fontSize="32" fontWeight="800" textAnchor="middle" fill={INK[1]} fontFamily="var(--font-display)">
          A
        </text>
        {shine(30, 26, 10, 3, 0)}
        <path d="M56 48H96C104 48 108 52 108 60V82C108 90 104 94 96 94H94V104L82 94H56C48 94 44 90 44 82V60C44 52 48 48 56 48Z" fill={K} />
        <text x="76" y="84" fontSize="30" fontWeight="800" textAnchor="middle" fill="#fff" fontFamily="var(--font-display)">
          B
        </text>
      </>
    ),
    pe: (
      <>
        {shadow(56, 104, 32)}
        <circle cx="56" cy="56" r="40" fill={L} />
        <g fill="none" stroke={INK[1]} strokeWidth="3.5">
          <path d="M16 56H96" />
          <path d="M56 16V96" />
          <path d="M28 28C42 44 42 68 28 84" />
          <path d="M84 28C70 44 70 68 84 84" />
        </g>
        {shine(40, 34, 12, 5)}
        <circle cx="98" cy="92" r="12" fill={K} />
        <rect x="96" y="80" width="20" height="10" rx="4" fill={K} />
        <circle cx="98" cy="92" r="4" fill={LIME[1]} />
      </>
    ),
    art: (
      <>
        {shadow(58, 106, 40)}
        <path d="M60 18C88 18 108 36 108 58C108 74 96 80 86 76C78 73 72 78 74 86C76 96 68 102 58 100C32 96 12 80 12 58C12 36 32 18 60 18Z" fill={W} />
        <circle cx="38" cy="44" r="9" fill={L} />
        <circle cx="62" cy="34" r="8" fill={K} />
        <circle cx="32" cy="68" r="8" fill={`url(#${p}A)`} />
        <circle cx="84" cy="44" r="7" fill={Y} />
        <circle cx="52" cy="80" r="6" fill={L} />
        {shine(46, 26, 14, 4, -10)}
        <g transform="rotate(40 86 70)">
          <rect x="82" y="30" width="9" height="46" rx="4.5" fill={K} />
          <rect x="82" y="74" width="9" height="8" fill="#D3D9C6" />
          <path d="M82 82H91L86.5 98Z" fill={LIME[1]} />
        </g>
      </>
    ),
    work: (
      <>
        {shadow(60, 104, 44)}
        <rect x="22" y="20" width="76" height="52" rx="8" fill={K} />
        <rect x="28" y="26" width="64" height="40" rx="4" fill={L} />
        <circle cx="60" cy="46" r="11" fill="none" stroke={INK[1]} strokeWidth="6" strokeDasharray="4.32 4.32" />
        <circle cx="60" cy="46" r="9" fill={INK[1]} />
        <circle cx="60" cy="46" r="3.5" fill={LIME[1]} />
        {shine(38, 32, 10, 3, 0)}
        <path d="M10 76H110L104 90C103 93 100 94 97 94H23C20 94 17 93 16 90Z" fill={W} />
        <rect x="50" y="76" width="20" height="4" rx="2" fill="#C9D1BB" />
      </>
    ),
    lang: (
      <>
        {shadow(52, 110, 26)}
        <path d="M52 6V18" stroke={INK[1]} strokeWidth="3" />
        <rect x="38" y="16" width="28" height="9" rx="4" fill={K} />
        <ellipse cx="52" cy="58" rx="32" ry="34" fill={L} />
        <ellipse cx="52" cy="58" rx="16" ry="34" fill="none" stroke={LIME[2]} strokeWidth="2.5" />
        <path d="M52 24V92" stroke={LIME[2]} strokeWidth="2.5" />
        {shine(36, 44, 5, 14, 15)}
        <rect x="38" y="90" width="28" height="9" rx="4" fill={K} />
        <path d="M46 99V112M52 99V114M58 99V112" stroke={INK[1]} strokeWidth="3" strokeLinecap="round" />
        <path d="M90 10H108C113 10 116 13 116 18V30C116 35 113 38 108 38H100L92 46V38H90C85 38 82 35 82 30V18C82 13 85 10 90 10Z" fill={W} />
        <circle cx="91" cy="24" r="3" fill={INK[1]} />
        <circle cx="99" cy="24" r="3" fill={INK[1]} />
        <circle cx="107" cy="24" r="3" fill={INK[1]} />
      </>
    ),
    flag: (
      <>
        {shadow(40, 108, 24)}
        <rect x="30" y="14" width="7" height="88" rx="3.5" fill={K} />
        <circle cx="33.5" cy="12" r="6" fill={L} />
        <path d="M37 20C54 12 68 30 86 22C94 19 100 18 108 21V58C100 55 94 56 86 59C68 66 54 48 37 56Z" fill={L} />
        <path d="M37 32C54 24 68 42 86 34C94 31 100 30 108 33V45C100 42 94 43 86 46C68 53 54 36 37 44Z" fill="#fff" opacity="0.9" />
        {shine(52, 22, 10, 3, -15)}
        <rect x="18" y="98" width="32" height="10" rx="5" fill={K} />
      </>
    ),
    lunch: (
      <>
        {shadow(60, 108, 40)}
        <path d="M68 52L104 14" stroke={D} strokeWidth="6" strokeLinecap="round" />
        <path d="M76 54L112 22" stroke={D} strokeWidth="6" strokeLinecap="round" />
        <path d="M22 58C26 40 94 40 98 58Z" fill={W} />
        <path d="M34 50q6-6 12 0t12 0 12 0 12 0" fill="none" stroke="#D3D9C6" strokeWidth="3" strokeLinecap="round" />
        <circle cx="46" cy="46" r="10" fill="#fff" />
        <circle cx="46" cy="46" r="5" fill={Y} />
        <path d="M16 58H104C104 84 86 102 60 102C34 102 16 84 16 58Z" fill={K} />
        <path d="M16 58H104C104 62 103.5 65 102.6 68H17.4C16.5 65 16 62 16 58Z" fill={L} />
        {shine(34, 74, 12, 4, -20)}
        <path d="M44 34q-4-8 0-14M60 32q-4-8 0-14M76 34q-4-8 0-14" fill="none" stroke="#C9D1BB" strokeWidth="3" strokeLinecap="round" />
      </>
    ),
    home: (
      <>
        {shadow(60, 110, 34)}
        <rect x="24" y="18" width="72" height="88" rx="12" fill={K} />
        <rect x="32" y="28" width="56" height="70" rx="6" fill={W} />
        <rect x="44" y="10" width="32" height="16" rx="6" fill={L} />
        {[40, 58, 76].map((y, i) => (
          <g key={y}>
            <rect x="38" y={y} width="12" height="12" rx="3.5" fill={i < 2 ? LIME[1] : "#E3E8D6"} />
            {i < 2 && <path d={`M41 ${y + 6}l3 3 5-6`} fill="none" stroke={INK[1]} strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />}
            <rect x="56" y={y + 4} width={i === 1 ? 18 : 24} height="4" rx="2" fill="#D3D9C6" />
          </g>
        ))}
        {shine(54, 14, 8, 2, 0)}
      </>
    ),
    activity: (
      <>
        {shadow(60, 110, 30)}
        {/* หูถ้วย: วงแหวนหนา ปลายทั้งสองฝังเข้าไปในตัวถ้วย */}
        <path d="M40 28C26 26 16 32 17 42C18 53 28 58 44 58" fill="none" stroke={LIME[2]} strokeWidth="9" strokeLinecap="round" />
        <path d="M80 28C94 26 104 32 103 42C102 53 92 58 76 58" fill="none" stroke={LIME[2]} strokeWidth="9" strokeLinecap="round" />
        <path d="M40 28C26 26 16 32 17 42C18 53 28 58 44 58" fill="none" stroke={LIME[1]} strokeWidth="4" strokeLinecap="round" opacity="0.7" />
        <path d="M80 28C94 26 104 32 103 42C102 53 92 58 76 58" fill="none" stroke={LIME[1]} strokeWidth="4" strokeLinecap="round" opacity="0.7" />
        <path d="M34 18H86V42C86 62 75 74 60 74C45 74 34 62 34 42Z" fill={L} />
        <ellipse cx="60" cy="18" rx="26" ry="5" fill={LIME[0]} />
        <ellipse cx="60" cy="19" rx="21" ry="3" fill={LIME[2]} opacity="0.45" />
        <path d="M60 32L63.5 40.2 72 41 65.6 46.8 67.6 55.2 60 50.8 52.4 55.2 54.4 46.8 48 41 56.5 40.2Z" fill="#fff" />
        {shine(44, 38, 4, 13, 0)}
        <path d="M54 72H66L68 86H52Z" fill={L} />
        <rect x="46" y="84" width="28" height="6" rx="3" fill={LIME[2]} />
        <rect x="36" y="88" width="48" height="16" rx="6" fill={W} />
        <rect x="48" y="93" width="24" height="5" rx="2.5" fill={LIME[1]} />
        <path d={sparkle(106, 14, 7)} fill={LIME[1]} />
        <path d={sparkle(14, 16, 5)} fill={LIME[0]} />
      </>
    ),
    trophy: null,
    other: (
      <>
        {shadow(56, 108, 36)}
        <rect x="20" y="16" width="62" height="86" rx="10" fill={W} />
        {[30, 46, 62, 78, 94].map((y) => (
          <circle key={y} cx="20" cy={y - 4} r="5" fill="none" stroke={INK[1]} strokeWidth="3.5" />
        ))}
        {[34, 46, 58, 70].map((y) => (
          <rect key={y} x="34" y={y} width={y === 70 ? 24 : 38} height="4" rx="2" fill="#D3D9C6" />
        ))}
        <g transform="rotate(32 92 60)">
          <rect x="86" y="18" width="13" height="64" rx="3" fill={L} />
          <rect x="86" y="12" width="13" height="10" rx="3" fill={K} />
          <path d="M86 82H99L92.5 98Z" fill={D} />
          <path d="M90.3 92H94.7L92.5 98Z" fill={INK[1]} />
        </g>
      </>
    ),
    sun: (
      <>
        {shadow()}
        <g stroke={SUN[2]} strokeWidth="7" strokeLinecap="round">
          {Array.from({ length: 8 }, (_, i) => {
            const a = (i * Math.PI) / 4;
            return <path key={i} d={`M${60 + Math.cos(a) * 34} ${56 + Math.sin(a) * 34}L${60 + Math.cos(a) * 44} ${56 + Math.sin(a) * 44}`} />;
          })}
        </g>
        <circle cx="60" cy="56" r="26" fill={Y} />
        {shine(50, 44, 9, 5)}
        <path d="M70 94C70 86 76 80 84 80C86 72 94 68 102 72C110 72 114 80 112 86C116 88 116 96 110 96H74C71 96 70 95 70 94Z" fill={W} />
      </>
    ),
    umbrella: (
      <>
        {shadow(60, 108, 30)}
        <path d="M14 64C14 38 35 20 60 20C85 20 106 38 106 64Q94.5 55 83 64Q71.5 55 60 64Q48.5 55 37 64Q25.5 55 14 64Z" fill={L} />
        <path d="M60 20Q48 42 37 64M60 20Q72 42 83 64M60 20V64" fill="none" stroke={LIME[2]} strokeWidth="2.5" opacity="0.7" />
        {shine(40, 36, 14, 5, -30)}
        <circle cx="60" cy="18" r="4" fill={INK[1]} />
        <rect x="57.5" y="62" width="5" height="32" fill={K} />
        <path d="M60 92V98A8 8 0 0 1 44 98" fill="none" stroke={INK[1]} strokeWidth="5.5" strokeLinecap="round" />
        {[
          [16, 80],
          [98, 84],
          [30, 98],
          [90, 104],
        ].map(([x, y]) => (
          <path key={x} d={`M${x} ${y - 9}C${x + 5} ${y - 2} ${x + 5} ${y + 3} ${x} ${y + 3}C${x - 5} ${y + 3} ${x - 5} ${y - 2} ${x} ${y - 9}Z`} fill={`url(#${p}A)`} />
        ))}
      </>
    ),
    mask: (
      <>
        {shadow()}
        <path d="M26 46C8 44 6 78 30 76" fill="none" stroke={INK[1]} strokeWidth="4.5" />
        <path d="M94 46C112 44 114 78 90 76" fill="none" stroke={INK[1]} strokeWidth="4.5" />
        <path d="M24 44C40 34 80 34 96 44L92 80C78 94 42 94 28 80Z" fill={W} />
        <path d="M30 56Q60 48 90 56M29 67Q60 60 91 67M31 78Q60 72 89 78" fill="none" stroke="#D3D9C6" strokeWidth="3" />
        <path d="M44 41Q60 36 76 41" fill="none" stroke={LIME[1]} strokeWidth="5" strokeLinecap="round" />
        <circle cx="60" cy="64" r="8" fill={L} />
        <circle cx="60" cy="64" r="3" fill={INK[1]} />
        {shine(42, 52, 12, 4, -10)}
        <circle cx="14" cy="24" r="4" fill="#A6AD98" />
        <circle cx="104" cy="20" r="5" fill="#A6AD98" />
        <circle cx="112" cy="36" r="2.5" fill="#A6AD98" />
        <circle cx="24" cy="12" r="2.5" fill="#A6AD98" />
      </>
    ),
    ferry: (
      <>
        <path d="M44 38V16" stroke={INK[1]} strokeWidth="3" />
        <path d="M44 16L60 21L44 27Z" fill={L} />
        <rect x="66" y="22" width="9" height="18" rx="3" fill={K} />
        <rect x="38" y="36" width="44" height="14" rx="5" fill={L} />
        <rect x="26" y="48" width="66" height="26" rx="7" fill={W} />
        {[34, 51, 68].map((x) => (
          <rect key={x} x={x} y="55" width="12" height="10" rx="3.5" fill={INK[1]} />
        ))}
        <path d="M10 72H110L97 96C95 99 92 100 88 100H32C28 100 25 99 23 96Z" fill={K} />
        <path d="M14 78H106L103 84H17Z" fill={LIME[1]} />
        {shine(36, 52, 8, 2.5, 0)}
        <path d="M4 104Q14 97 24 104T44 104T64 104T84 104T104 104T124 104V118H4Z" fill={`url(#${p}A)`} />
      </>
    ),
    moon: (
      <>
        {shadow(56, 108, 30)}
        <path d="M70 14A44 44 0 1 0 108 82A36 36 0 1 1 70 14Z" fill={L} />
        {shine(36, 40, 6, 16, 20)}
        <path d={sparkle(96, 26, 8)} fill={INK[1]} />
        <path d={sparkle(108, 50, 5)} fill={LIME[2]} />
        <text x="82" y="62" fontSize="16" fontWeight="800" fill={INK[1]} fontFamily="var(--font-display)">
          z
        </text>
        <text x="92" y="48" fontSize="11" fontWeight="800" fill={INK[1]} fontFamily="var(--font-display)">
          z
        </text>
      </>
    ),
    bubble: (
      <>
        {shadow()}
        <path d="M62 30C88 30 108 45 108 64C108 83 88 97 62 97C56 97 50 96 45 94L28 102L32 87C22 81 16 73 16 64C16 45 36 30 62 30Z" fill={L} />
        {[44, 62, 80].map((x) => (
          <circle key={x} cx={x} cy="64" r="6" fill="#141414" />
        ))}
        {shine(38, 44, 10, 4, -15)}
        <path d="M30 10C46 10 58 19 58 31C58 43 46 52 30 52C27 52 24 52 21 51L10 56L13 46C7 42 2 37 2 31C2 19 14 10 30 10Z" fill={K} transform="translate(2 4) scale(.82)" />
        <path d={sparkle(104, 20, 7)} fill={LIME[2]} />
      </>
    ),
    key: (
      <>
        {shadow()}
        <circle cx="42" cy="46" r="28" fill={L} />
        <circle cx="42" cy="46" r="11" fill="#EDF2DF" />
        <path d="M60 64L98 102L108 92L100 84L106 78L98 70L92 76L70 54Z" fill={K} />
        {shine(30, 30, 9, 4, -35)}
        <rect x="72" y="14" width="34" height="22" rx="7" fill={W} transform="rotate(14 89 25)" />
        <circle cx="78" cy="22" r="3" fill={LIME[2]} />
        <path d="M86 26h14" stroke={LIME[2]} strokeWidth="4" strokeLinecap="round" transform="rotate(14 89 25)" />
      </>
    ),
    heart: (
      <>
        {shadow()}
        <path d="M60 100C30 80 12 62 12 42C12 26 24 16 38 16C48 16 56 22 60 30C64 22 72 16 82 16C96 16 108 26 108 42C108 62 90 80 60 100Z" fill={L} />
        {shine(34, 36, 11, 5, -35)}
        <path d={sparkle(98, 16, 8)} fill={INK[1]} />
        <path d={sparkle(16, 86, 5)} fill={LIME[2]} />
      </>
    ),
    crown: (
      <>
        {shadow()}
        <path d="M16 38L38 62L60 26L82 62L104 38L96 92H24Z" fill={Y} />
        <rect x="22" y="86" width="76" height="12" rx="6" fill={K} />
        {[16, 60, 104].map((x, i) => (
          <circle key={x} cx={x} cy={i === 1 ? 24 : 36} r="7" fill={L} />
        ))}
        <circle cx="60" cy="68" r="7" fill="#fff" opacity=".85" />
        {shine(34, 58, 4, 12, 20)}
      </>
    ),
    star: (
      <>
        {shadow()}
        <path d="M60 10L74 42L108 45L82 67L90 101L60 83L30 101L38 67L12 45L46 42Z" fill={L} strokeLinejoin="round" />
        <circle cx="50" cy="58" r="4" fill="#141414" />
        <circle cx="70" cy="58" r="4" fill="#141414" />
        <path d="M53 68Q60 74 67 68" fill="none" stroke="#141414" strokeWidth="3" strokeLinecap="round" />
        {shine(44, 40, 4, 10, 25)}
      </>
    ),
    ghost: (
      <>
        {shadow()}
        <path d="M24 100V52C24 30 40 14 60 14C80 14 96 30 96 52V100L84 92L72 100L60 92L48 100L36 92Z" fill={W} />
        <ellipse cx="48" cy="52" rx="6" ry="8" fill="#141414" />
        <ellipse cx="72" cy="52" rx="6" ry="8" fill="#141414" />
        <ellipse cx="60" cy="70" rx="7" ry="5" fill={LIME[1]} />
        {shine(38, 32, 10, 4, -30)}
        <path d={sparkle(104, 24, 7)} fill={LIME[2]} />
      </>
    ),
  };
  art.trophy = art.activity;

  return (
    <svg viewBox="0 0 120 120" className={className} aria-hidden>
      <defs>
        <Grad id={`${p}L`} c={LIME} />
        <Grad id={`${p}K`} c={INK} />
        <Grad id={`${p}W`} c={WHITE} />
        <Grad id={`${p}A`} c={SKY} />
        <Grad id={`${p}Y`} c={SUN} />
        <Grad id={`${p}D`} c={WOOD} />
        <radialGradient id={`${p}S`}>
          <stop offset="0" stopColor="#000" stopOpacity="0.3" />
          <stop offset="1" stopColor="#000" stopOpacity="0" />
        </radialGradient>
        <filter id={`${p}b`} x="-50%" y="-50%" width="200%" height="200%">
          <feGaussianBlur stdDeviation="2" />
        </filter>
      </defs>
      {art[name]}
    </svg>
  );
}

