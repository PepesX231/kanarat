// ชุดลายเส้นหมึกของเว็บ: ฟิลเตอร์ขอบหยาบ ตัวละครวาดมือ และไอคอน (ดู docs/ART_DIRECTION.md)
import type { CSSProperties, ReactNode } from "react";

export const INK = "#000000";
export const CORAL = "#F28C7E";
export const BLUSH = "#FFA3B5";

/** ฟิลเตอร์ SVG ใช้ทั้งเว็บ วางครั้งเดียวใน layout */
export function InkDefs() {
  return (
    <svg width="0" height="0" aria-hidden className="absolute">
      <defs>
        {/* เส้นหมึก: สั่นนิด ๆ เหมือนวาดด้วยพู่กัน */}
        <filter id="ink" x="-10%" y="-10%" width="120%" height="120%">
          <feTurbulence type="fractalNoise" baseFrequency="0.045" numOctaves="2" seed="4" result="n" />
          <feDisplacementMap in="SourceGraphic" in2="n" scale="2.6" xChannelSelector="R" yChannelSelector="G" />
        </filter>
        {/* สี่เหลี่ยมพื้นหลัง: ขอบแตก + เนื้อพู่กันแห้ง */}
        <filter id="rough" x="-6%" y="-6%" width="112%" height="112%">
          <feTurbulence type="fractalNoise" baseFrequency="0.035" numOctaves="3" seed="7" result="n" />
          <feDisplacementMap in="SourceGraphic" in2="n" scale="9" xChannelSelector="R" yChannelSelector="G" result="d" />
          <feTurbulence type="fractalNoise" baseFrequency="0.06 0.7" numOctaves="2" seed="11" result="g" />
          <feColorMatrix in="g" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 -14 10.7" result="holes" />
          <feComposite in="d" in2="holes" operator="in" />
        </filter>
      </defs>
    </svg>
  );
}

export type Hair = "bob" | "bun" | "spiky" | "cap" | "float" | "short";

/** ตัวละครครึ่งตัวสไตล์หมึก: ผมดำทึบ ตาจุด แก้มชมพูมีขีด ตัวสีขาว */
export function Doodle({
  hair = "bob",
  glasses = false,
  phones = false,
  mouth = "smile",
  className,
  style,
}: {
  hair?: Hair;
  glasses?: boolean;
  phones?: boolean;
  mouth?: "smile" | "o" | "flat";
  className?: string;
  style?: CSSProperties;
}) {
  const s = { stroke: INK, strokeWidth: 5, strokeLinecap: "round" as const, strokeLinejoin: "round" as const };
  return (
    <svg viewBox="0 0 200 230" className={className} style={style} aria-hidden>
      <g filter="url(#ink)">
        {/* ผมด้านหลัง */}
        {hair === "bob" && <path d="M46 96C38 34 162 34 154 96L156 150C150 160 140 158 136 150L64 150C60 158 50 160 44 150Z" fill={INK} />}
        {hair === "float" && (
          <g className="hair">
            {/* ผมลอยขึ้นในน้ำ: ก้อนผมดำทึบพองขึ้น + ปอยผมหลุดออกมา */}
            <path
              d="M52 104C34 78 36 44 58 28C74 16 86 30 94 14C104-2 128 4 126 22C125 32 140 24 150 36C166 54 164 84 148 104Z"
              fill={INK}
            />
            <g fill="none" stroke={INK} strokeWidth={11} strokeLinecap="round">
              <path d="M66 32C52 22 60 12 46 6" />
              <path d="M124 20C136 10 134 4 150 4" />
              <path d="M154 62C170 54 172 42 186 40" />
              <path d="M44 74C30 66 26 56 14 56" />
            </g>
          </g>
        )}
        {/* ตัว + ปกเสื้อนักเรียน */}
        <path d="M30 230C32 186 62 166 100 166C138 166 168 186 170 230Z" fill="#fff" {...s} />
        <path d="M80 168L100 194L120 168" fill="none" {...s} />
        <path d="M100 194V230" fill="none" {...s} strokeWidth={3} />
        <path d="M89 150V168M111 150V168" fill="none" {...s} />
        {/* หู */}
        <path d="M57 104C46 100 45 124 58 122M143 104C154 100 155 124 142 122" fill="#fff" {...s} />
        {/* หน้า */}
        <path d="M56 92C56 46 144 46 144 92C146 134 126 154 100 154C74 154 54 134 56 92Z" fill="#fff" {...s} />
        {/* ผมด้านหน้า */}
        {hair === "bob" && <path d="M52 100C46 44 154 44 148 100C132 84 110 80 100 70C90 82 70 88 52 100Z" fill={INK} />}
        {hair === "short" && <path d="M54 96C48 42 152 42 146 96C140 80 128 74 116 72C104 80 76 80 62 74C58 80 56 88 54 96Z" fill={INK} />}
        {hair === "bun" && (
          <>
            <circle cx="100" cy="30" r="20" fill={INK} />
            <path d="M54 94C50 46 150 46 146 94C134 70 66 70 54 94Z" fill={INK} />
          </>
        )}
        {hair === "spiky" && (
          <path d="M52 94L48 58L64 66L66 38L84 54L94 28L106 50L120 30L126 54L144 42L140 64L154 60L148 94C132 74 70 74 52 94Z" fill={INK} />
        )}
        {hair === "cap" && (
          <>
            <path d="M54 86C54 40 146 40 146 86Z" fill={INK} />
            <path d="M120 84L176 88C180 96 166 98 120 92Z" fill={INK} />
          </>
        )}
        {hair === "float" && <path d="M54 98C50 50 150 50 146 98C128 76 112 78 100 66C88 80 70 78 54 98Z" fill={INK} />}
        {/* แก้ม */}
        <ellipse cx="72" cy="128" rx="11" ry="6.5" fill={BLUSH} />
        <ellipse cx="128" cy="128" rx="11" ry="6.5" fill={BLUSH} />
        <path d="M65 132L70 124M71 133L76 125M77 133L81 126M122 132L127 124M128 133L133 125M134 133L138 126" stroke={INK} strokeWidth={2.2} strokeLinecap="round" />
        {/* ตา */}
        <circle cx="82" cy="110" r="4.8" fill={INK} />
        <circle cx="118" cy="110" r="4.8" fill={INK} />
        {glasses && (
          <g fill="none" {...s} strokeWidth={4}>
            <circle cx="82" cy="110" r="15" />
            <circle cx="118" cy="110" r="15" />
            <path d="M97 109C99 106 101 106 103 109M67 108L57 104M133 108L143 104" />
          </g>
        )}
        {/* จมูก ปาก */}
        <path d="M100 114C97 124 96 128 103 129" fill="none" {...s} strokeWidth={4} />
        {mouth === "smile" && <path d="M90 139C96 145 105 145 111 139" fill="none" {...s} strokeWidth={4} />}
        {mouth === "flat" && <path d="M92 141H109" fill="none" {...s} strokeWidth={4} />}
        {mouth === "o" && <ellipse cx="100" cy="141" rx="5" ry="6" fill={INK} />}
        {/* หูฟัง */}
        {phones && (
          <>
            <path d="M48 108C38 20 162 20 152 108" fill="none" stroke={INK} strokeWidth={9} strokeLinecap="round" />
            <rect x="36" y="94" width="20" height="36" rx="9" fill={INK} />
            <rect x="144" y="94" width="20" height="36" rx="9" fill={INK} />
          </>
        )}
      </g>
    </svg>
  );
}

/** โปสเตอร์หัวหน้า: สี่เหลี่ยมคอรัลขอบหยาบ + ตัวละครล้นขอบ (ของเด่นชิ้นเดียวของแต่ละหน้า) */
export function Poster({
  children,
  character,
  tone = CORAL,
  className = "",
}: {
  children: ReactNode;
  character?: ReactNode;
  tone?: string;
  className?: string;
}) {
  return (
    <section className={`relative isolate overflow-hidden ${className}`}>
      <svg className="absolute inset-x-2 inset-y-2.5 -z-10 h-[calc(100%-20px)] w-[calc(100%-16px)] overflow-visible" aria-hidden>
        <rect width="100%" height="100%" fill={tone} filter="url(#rough)" />
      </svg>
      <div className="relative min-h-40 px-6 py-6 pr-[38%]">{children}</div>
      {character && <div className="pointer-events-none absolute -bottom-1 right-1 w-[40%] max-w-44">{character}</div>}
    </section>
  );
}

const PATHS = {
  today: (
    <>
      <rect x="3.5" y="5" width="17" height="15.5" rx="3" />
      <path d="M3.5 10h17M8 3v4M16 3v4" />
      <path d="M8 14.5l2.5 2.5 5-5" />
    </>
  ),
  map: (
    <>
      <path d="M3 7l6-3 6 3 6-3v13l-6 3-6-3-6 3z" />
      <path d="M9 4v13M15 7v13" />
    </>
  ),
  music: (
    <>
      <path d="M9 18V5.5l11-2.5v13" />
      <circle cx="6" cy="18" r="3" />
      <circle cx="17" cy="16" r="3" />
    </>
  ),
  chat: <path d="M4 5h16v11H10l-6 4.5z" />,
  search: (
    <>
      <circle cx="10.5" cy="10.5" r="6.5" />
      <path d="M15.5 15.5L21 21" />
    </>
  ),
  umbrella: (
    <>
      <path d="M2.5 12C2.5 6.5 7 3 12 3s9.5 3.5 9.5 9c-1.6-1.4-3.4-1.4-4.8 0-1.4-1.4-3.4-1.4-4.7 0-1.4-1.4-3.4-1.4-4.8 0-1.4-1.4-3.2-1.4-4.7 0z" />
      <path d="M12 12v7a2 2 0 0 1-4 0" />
    </>
  ),
  sun: (
    <>
      <circle cx="12" cy="12" r="4" />
      <path d="M12 2v2.5M12 19.5V22M2 12h2.5M19.5 12H22M4.9 4.9l1.8 1.8M17.3 17.3l1.8 1.8M4.9 19.1l1.8-1.8M17.3 6.7l1.8-1.8" />
    </>
  ),
  mask: (
    <>
      <path d="M4.5 8.5C7.5 7.5 9.5 7 12 7s4.5.5 7.5 1.5V13c0 3-3.5 6-7.5 6s-7.5-3-7.5-6z" />
      <path d="M4.5 10H2.5M19.5 10h2M8.5 11.5h7M8.5 14.5h7" />
    </>
  ),
  boat: (
    <>
      <path d="M3 14h18l-3 5H6z" />
      <path d="M6 14V9.5h9l3 4.5M9 9.5V6.5h4v3" />
      <path d="M2 21.5c1.5 0 1.5-1 3-1s1.5 1 3 1 1.5-1 3-1 1.5 1 3 1 1.5-1 3-1 1.5 1 3 1" />
    </>
  ),
  door: (
    <>
      <path d="M6 21V3.5h12V21M3 21h18" />
      <circle cx="14.5" cy="12.5" r=".9" fill="currentColor" />
    </>
  ),
  person: (
    <>
      <circle cx="12" cy="8" r="4" />
      <path d="M4 21c1-4.2 4-6.2 8-6.2s7 2 8 6.2" />
    </>
  ),
  play: <path d="M8 5l11 7-11 7z" fill="currentColor" />,
  pause: <path d="M7 5h3.5v14H7zM13.5 5H17v14h-3.5z" fill="currentColor" />,
  next: <path d="M5 5l9 7-9 7zM18 5v14" fill="currentColor" />,
  plus: <path d="M12 5v14M5 12h14" />,
  close: <path d="M6 6l12 12M18 6L6 18" />,
  back: <path d="M15 5l-7 7 7 7" />,
  send: <path d="M4 12l16-8-6 16-3-6.5z" />,
  lock: (
    <>
      <rect x="5" y="10.5" width="14" height="10" rx="2.5" />
      <path d="M8 10.5V8a4 4 0 0 1 8 0v2.5" />
    </>
  ),
  hash: <path d="M9 4L7 20M17 4l-2 16M4 9h16M3.5 15h16" />,
  pin: (
    <>
      <path d="M12 21s7-6 7-12a7 7 0 0 0-14 0c0 6 7 12 7 12z" />
      <circle cx="12" cy="9" r="2.5" />
    </>
  ),
  clock: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 7v5l3.5 2" />
    </>
  ),
  stairs: <path d="M3 20h5v-5h5v-5h5V5h3" />,
  rain: (
    <>
      <path d="M7 15a4.5 4.5 0 0 1-.5-9 6 6 0 0 1 11.5 1.5A3.8 3.8 0 0 1 17.5 15z" />
      <path d="M8 18l-1 2.5M12.5 18l-1 2.5M17 18l-1 2.5" />
    </>
  ),
  heat: (
    <>
      <path d="M10 14.5V4.5a2 2 0 0 1 4 0v10a4 4 0 1 1-4 0z" />
      <path d="M12 9v7" />
    </>
  ),
  people: (
    <>
      <circle cx="8.5" cy="8" r="3" />
      <circle cx="16.5" cy="9" r="2.5" />
      <path d="M2.5 20c.6-3.6 2.8-5.5 6-5.5s5.4 1.9 6 5.5M14.5 14.6c3-.6 6 .8 7 5.4" />
    </>
  ),
  flag: (
    <>
      <path d="M5 21V3.5" />
      <path d="M5 4h12l-2.5 4L17 12H5" />
    </>
  ),
  info: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 11v6M12 7.5v.5" />
    </>
  ),
  swap: <path d="M7 4L3.5 7.5 7 11M3.5 7.5H17M17 13l3.5 3.5L17 20M20.5 16.5H7" />,
  check: <path d="M5 12.5l4.5 4.5L19 7.5" />,
  trash: <path d="M4.5 6.5h15M9.5 6.5V4h5v2.5M6.5 6.5l1 14h9l1-14" />,
  report: <path d="M5 21V4h11l-2 3.5L16 11H5" />,
  book: (
    <>
      <path d="M12 6.5C10 5 7 4.5 3.5 5v13.5c3.5-.5 6.5 0 8.5 1.5 2-1.5 5-2 8.5-1.5V5c-3.5-.5-6.5 0-8.5 1.5z" />
      <path d="M12 6.5V20" />
    </>
  ),
  timer: (
    <>
      <circle cx="12" cy="13.5" r="7.5" />
      <path d="M12 13.5V9.5M9.5 2.5h5M18.5 6.5l1.5-1.5" />
    </>
  ),
} satisfies Record<string, ReactNode>;

export type IconName = keyof typeof PATHS;

/** ไอคอนลายเส้นหมึก (เส้น 2 px ปลายมน + ฟิลเตอร์สั่นนิด ๆ) */
export function Icon({ name, size = 24, className = "", label }: { name: IconName; size?: number; className?: string; label?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      width={size}
      height={size}
      className={className}
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      role={label ? "img" : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
    >
      {PATHS[name]}
    </svg>
  );
}

/** ขีดเส้นใต้แบบพู่กัน */
export function Scribble({ className = "", color = INK }: { className?: string; color?: string }) {
  return (
    <svg viewBox="0 0 120 10" preserveAspectRatio="none" className={className} aria-hidden>
      <path d="M2 6C30 2 60 9 118 3" fill="none" stroke={color} strokeWidth={3.5} strokeLinecap="round" filter="url(#ink)" />
    </svg>
  );
}
