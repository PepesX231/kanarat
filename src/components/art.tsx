// ภาพประกอบของเว็บ สไตล์ "รูปทรง": รูปเรขาคณิตแบน สีทึบ ไม่มีเส้นขอบ ไม่มีลายมือ
// ทุกภาพประกอบจากวงกลม ครึ่งวงกลม เสี้ยววงกลม สามเหลี่ยม และสี่เหลี่ยมมน ในจานสีเดียวกันทั้งเว็บ
import type { CSSProperties, ReactNode } from "react";

/** จานสีของเว็บ */
export const C = {
  ink: "#141414",
  cream: "#EDF2DF",
  pale: "#E2E9CF",
  white: "#FFFFFF",
  pink: "#F07C8C",
  lilac: "#8B84F0",
  mustard: "#B5D45B",
  teal: "#2E7A66",
  mint: "#CDEBDD",
  sky: "#7DBDF2",
  peach: "#F6A46B",
  lime: "#B5D45B",
  red: "#E5483B",
};

/* ------------------------------------------------------------------ */
/* วิชา                                                                */
/* ------------------------------------------------------------------ */

export type SubjectKey =
  | "thai" | "math" | "sci" | "social" | "eng" | "pe" | "art" | "work" | "lang" | "flag" | "lunch" | "home" | "activity" | "other";

export const SUBJECT: Record<SubjectKey, { name: string; color: string; soft: string }> = {
  thai: { name: "ภาษาไทย", color: C.lime, soft: C.pale },
  math: { name: "คณิตศาสตร์", color: C.lime, soft: C.pale },
  sci: { name: "วิทยาศาสตร์", color: C.lime, soft: C.pale },
  social: { name: "สังคมศึกษา", color: C.lime, soft: C.pale },
  eng: { name: "ภาษาอังกฤษ", color: C.lime, soft: C.pale },
  pe: { name: "สุขศึกษา พละ", color: C.lime, soft: C.pale },
  art: { name: "ศิลปะ ดนตรี", color: C.lime, soft: C.pale },
  work: { name: "การงาน เทคโน", color: C.lime, soft: C.pale },
  lang: { name: "ภาษาต่างประเทศ", color: C.lime, soft: C.pale },
  flag: { name: "หน้าเสาธง", color: C.lime, soft: C.pale },
  lunch: { name: "พักกลางวัน", color: C.lime, soft: C.pale },
  home: { name: "โฮมรูม", color: C.lime, soft: C.pale },
  activity: { name: "กิจกรรม", color: C.lime, soft: C.pale },
  other: { name: "อื่น ๆ", color: C.lime, soft: C.pale },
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

/** ภาพประจำวิชา (viewBox 0 0 100 100) รูปทรงแบนล้วน */
export function SubjectArt({ k }: { k: SubjectKey }) {
  const c = SUBJECT[k].color;
  const ink = C.ink;
  switch (k) {
    case "math":
      return (
        <g>
          <path d="M10 90V26L74 90Z" fill={c} />
          <path d="M54 10A36 36 0 0 1 90 46H54Z" fill={ink} />
          <circle cx="30" cy="70" r="7" fill={C.white} />
          <path d="M70 62h8v8h8v8h-8v8h-8v-8h-8v-8h8z" fill={ink} />
        </g>
      );
    case "sci":
      return (
        <g>
          <path d="M38 8H62V36L86 80C90 88 86 94 78 94H22C14 94 10 88 14 80L38 36Z" fill={ink} />
          <path d="M23 66H77L84 80C87 86 84 90 78 90H22C16 90 13 86 16 80Z" fill={c} />
          <circle cx="42" cy="78" r="5" fill={C.white} />
          <circle cx="58" cy="50" r="4" fill={c} />
          <circle cx="50" cy="26" r="3" fill={c} />
        </g>
      );
    case "thai":
      return (
        <g>
          <path d="M8 20C22 14 38 14 50 24V90C38 82 22 80 8 84Z" fill={c} />
          <path d="M92 20C78 14 62 14 50 24V90C62 82 78 80 92 84Z" fill={ink} />
          <text x="71" y="66" fontSize="30" fontWeight="700" textAnchor="middle" fill={C.white} fontFamily="var(--font-display)">
            ก
          </text>
        </g>
      );
    case "eng":
      return (
        <g>
          <path d="M16 14H84C89 14 92 17 92 22V60C92 65 89 68 84 68H46L24 88V68H16C11 68 8 65 8 60V22C8 17 11 14 16 14Z" fill={c} />
          <text x="50" y="52" fontSize="30" fontWeight="700" textAnchor="middle" fill={ink} fontFamily="var(--font-display)">
            Aa
          </text>
        </g>
      );
    case "social":
      return (
        <g>
          <circle cx="50" cy="44" r="36" fill={c} />
          <path d="M50 8A36 36 0 0 0 50 80Z" fill={ink} />
          <circle cx="66" cy="30" r="8" fill={C.white} />
          <rect x="47" y="80" width="6" height="10" fill={ink} />
          <rect x="32" y="88" width="36" height="6" rx="3" fill={ink} />
        </g>
      );
    case "pe":
      return (
        <g>
          <circle cx="50" cy="50" r="40" fill={ink} />
          <path d="M50 10A40 40 0 0 1 90 50H50Z" fill={c} />
          <path d="M10 50A40 40 0 0 0 50 90V50Z" fill={c} />
        </g>
      );
    case "art":
      return (
        <g>
          <path d="M50 8C24 8 8 28 8 52C8 76 28 92 50 92C60 92 62 84 58 78C54 72 58 64 66 64H80C88 64 92 58 92 50C92 26 74 8 50 8Z" fill={c} />
          <circle cx="30" cy="44" r="8" fill={ink} />
          <circle cx="50" cy="28" r="8" fill={C.white} />
          <circle cx="72" cy="36" r="8" fill={C.mustard} />
          <circle cx="32" cy="70" r="8" fill={C.sky} />
        </g>
      );
    case "work":
      return (
        <g>
          <rect x="8" y="14" width="84" height="58" rx="10" fill={ink} />
          <rect x="16" y="22" width="68" height="42" rx="5" fill={c} />
          <path d="M38 34L28 43L38 52M62 34L72 43L62 52" fill="none" stroke={ink} strokeWidth="6" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M40 72H60L64 88H36Z" fill={ink} />
        </g>
      );
    case "lang":
      return (
        <g>
          <path d="M14 10H58C62 10 64 12 64 16V46C64 50 62 52 58 52H32L18 64V52H14C10 52 8 50 8 46V16C8 12 10 10 14 10Z" fill={c} />
          <path d="M42 38H86C90 38 92 40 92 44V74C92 78 90 80 86 80H82V92L68 80H42C38 80 36 78 36 74V44C36 40 38 38 42 38Z" fill={ink} />
          <text x="64" y="70" fontSize="26" fontWeight="700" textAnchor="middle" fill={C.white}>
            文
          </text>
        </g>
      );
    case "flag":
      return (
        <g>
          <rect x="14" y="6" width="7" height="90" rx="3.5" fill={ink} />
          <rect x="21" y="12" width="68" height="46" rx="4" fill={C.white} />
          <rect x="21" y="12" width="68" height="8" fill={C.red} />
          <rect x="21" y="50" width="68" height="8" fill={C.red} />
          <rect x="21" y="27" width="68" height="16" fill="#2B3A8F" />
        </g>
      );
    case "lunch":
      return (
        <g>
          <path d="M8 50H92A42 42 0 0 1 8 50Z" fill={ink} />
          <rect x="24" y="16" width="7" height="26" rx="3.5" fill={c} />
          <rect x="40" y="10" width="7" height="32" rx="3.5" fill={c} />
          <rect x="56" y="16" width="7" height="26" rx="3.5" fill={c} />
          <path d="M70 8L90 40" stroke={c} strokeWidth="6" strokeLinecap="round" />
        </g>
      );
    case "home":
      return (
        <g>
          <path d="M10 46L50 10L90 46V90H10Z" fill={c} />
          <rect x="40" y="58" width="20" height="32" rx="3" fill={ink} />
          <circle cx="50" cy="38" r="8" fill={C.white} />
        </g>
      );
    case "activity":
      return (
        <g>
          <path d="M50 6L62 36L94 38L69 58L77 90L50 72L23 90L31 58L6 38L38 36Z" fill={c} />
          <circle cx="50" cy="52" r="12" fill={ink} />
        </g>
      );
    default:
      return (
        <g>
          <rect x="14" y="10" width="72" height="84" rx="12" fill={c} />
          <rect x="26" y="30" width="48" height="8" rx="4" fill={ink} />
          <rect x="26" y="48" width="48" height="8" rx="4" fill={ink} />
          <rect x="26" y="66" width="28" height="8" rx="4" fill={ink} />
        </g>
      );
  }
}

/** ไอคอน 3D เจนจาก Canva (public/art3d/*.png พื้นขาว ใช้ multiply ให้พื้นขาวหายบนพื้นสีอ่อน) */
const ICONS_3D = new Set<SubjectKey>(["math", "sci", "thai", "social"]);

/** ไอคอนวิชาที่วาดใน Figma (public/art/*.svg) ที่เหลือใช้รูปทรงในโค้ด */
const FIGMA_ICONS = new Set<SubjectKey>(["math", "sci", "thai", "social", "eng", "pe", "art", "work", "lang"]);

/** ภาพประจำวิชาแบบพร้อมใช้ */
export function SubjectIcon({ k, className }: { k: SubjectKey; className?: string }) {
  if (ICONS_3D.has(k))
    // eslint-disable-next-line @next/next/no-img-element -- รูปเล็ก 200px ไม่ต้องผ่าน next/image
    return <img src={`/art3d/${k}.png`} alt="" aria-hidden className={`scale-[1.3] object-contain mix-blend-multiply ${className ?? ""}`} draggable={false} />;
  if (FIGMA_ICONS.has(k))
    // eslint-disable-next-line @next/next/no-img-element -- svg เล็ก ๆ ไม่ต้องผ่าน next/image
    return <img src={`/art/${k}.svg`} alt="" aria-hidden className={`object-contain ${className ?? ""}`} draggable={false} />;
  return (
    <svg viewBox="0 0 100 100" className={className} aria-hidden>
      <SubjectArt k={k} />
    </svg>
  );
}

/* ------------------------------------------------------------------ */
/* ของตกแต่ง                                                          */
/* ------------------------------------------------------------------ */

/** กลุ่มรูปทรงประดับมุมการ์ดหัวหน้า (มี 4 แบบ) */
export function Shapes({ variant = 0, a = C.ink, b = C.white, className = "" }: { variant?: number; a?: string; b?: string; className?: string }) {
  const sets = [
    // ครึ่งวงกลม + วงกลม + เสี้ยว
    <g key="0">
      <path d="M20 140A60 60 0 0 1 140 140Z" fill={a} />
      <circle cx="112" cy="46" r="24" fill={b} />
      <path d="M40 20A40 40 0 0 1 80 60H40Z" fill={b} opacity="0.55" />
    </g>,
    // สามเหลี่ยม + วงกลมใหญ่
    <g key="1">
      <circle cx="96" cy="88" r="52" fill={b} opacity="0.55" />
      <path d="M24 140L72 40L120 140Z" fill={a} />
      <circle cx="128" cy="30" r="14" fill={a} />
    </g>,
    // เสี้ยววงกลมซ้อน
    <g key="2">
      <path d="M140 140H60A80 80 0 0 1 140 60Z" fill={a} />
      <path d="M140 60A40 40 0 0 1 100 20H140Z" fill={b} />
      <circle cx="46" cy="62" r="18" fill={b} opacity="0.55" />
    </g>,
    // สี่เหลี่ยมมน + ครึ่งวงกลมตั้ง
    <g key="3">
      <rect x="62" y="26" width="64" height="64" rx="18" fill={b} opacity="0.55" />
      <path d="M30 140V60A40 40 0 0 1 70 100V140Z" fill={a} />
      <circle cx="108" cy="118" r="18" fill={a} />
    </g>,
  ];
  return (
    <svg viewBox="0 0 140 140" className={className} aria-hidden>
      {sets[variant % sets.length]}
    </svg>
  );
}

/** การ์ด: มุมมนใหญ่ สีทึบ ไม่มีขอบ ไม่มีเงา */
export function Card({ children, color = C.white, className = "", style }: { children: ReactNode; color?: string; className?: string; style?: CSSProperties }) {
  return (
    <div className={`relative overflow-hidden rounded-[30px] ${className}`} style={{ background: color, ...style }}>
      {children}
    </div>
  );
}

/** หัวหน้าแต่ละแท็บ: ชื่ออย่างเดียว ตัวใหญ่ + รูปทรงมุมขวา */
export function Hero({ title, color, variant = 0, art, children }: { title: string; color: string; variant?: number; art?: ReactNode; children?: ReactNode }) {
  const dark = color === C.ink;
  return (
    <Card color={color} className={`rise min-h-[128px] p-6 pr-[26%] ${dark ? "text-white" : ""}`}>
      {art ?? (
        <Shapes
          variant={variant}
          a={dark ? C.lime : C.ink}
          b={C.white}
          className="pointer-events-none absolute -bottom-2 -right-2 w-[30%] max-w-36"
        />
      )}
      <h1 className="relative font-hand text-[clamp(1.7rem,8vw,2.2rem)] font-bold leading-[1.1]">{title}</h1>
      {children && <div className="relative mt-4">{children}</div>}
    </Card>
  );
}

/** เรือข้ามฟาก (viewBox 0 0 100 100) */
export function FerryArt({ color = C.white }: { color?: string }) {
  return (
    <g>
      <path d="M30 34V12L52 20L30 28Z" fill={C.pink} />
      <rect x="27" y="34" width="46" height="22" rx="5" fill={color} />
      <rect x="35" y="40" width="10" height="8" rx="2" fill={C.ink} />
      <rect x="55" y="40" width="10" height="8" rx="2" fill={C.ink} />
      <path d="M6 56H94L82 78H18Z" fill={C.ink} />
      <path d="M2 86C14 80 22 92 34 86S52 80 64 86 84 92 98 84V96H2Z" fill={C.sky} />
    </g>
  );
}

/** กองวัตถุ 3D (Canva) สำหรับมุมการ์ดหัว ใช้บนพื้นสีอ่อนเท่านั้น (multiply) */
export function Pile3D({ items }: { items: SubjectKey[] }) {
  const spots = [
    "right-[-6px] bottom-[-8px] w-[34%] max-w-[150px] rotate-[8deg]",
    "right-[26%] bottom-[-14px] w-[24%] max-w-[104px] -rotate-[10deg]",
    "right-[4%] top-[-10px] w-[20%] max-w-[88px] rotate-[14deg]",
  ];
  return (
    <div className="pointer-events-none absolute inset-0" aria-hidden>
      {items.slice(0, 3).map((k, i) => (
        // eslint-disable-next-line @next/next/no-img-element -- รูปเล็ก
        <img key={k} src={`/art3d/${k}.png`} alt="" className={`float absolute mix-blend-multiply ${spots[i]}`} style={{ animationDelay: `${i * 0.6}s` }} draggable={false} />
      ))}
    </div>
  );
}
