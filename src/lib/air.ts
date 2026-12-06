// ค่าฝุ่น PM2.5 จากสถานีกรมควบคุมมลพิษ (Air4Thai) ที่ใกล้โรงเรียนที่สุด
export const SCHOOL_LOCATION = { lat: 14.0197, lon: 100.5381 }; // ตำแหน่งโรงเรียนบน Google Maps (2G9Q+V7C)

export type AirLevel = { key: "blue" | "green" | "yellow" | "orange" | "red"; label: string; advice: string };

/** เกณฑ์ PM2.5 เฉลี่ย 24 ชม. ของไทย (มคก./ลบ.ม.) */
export function pm25Level(v: number): AirLevel {
  if (v <= 15) return { key: "blue", label: "ดีมาก", advice: "อากาศดี ทำกิจกรรมกลางแจ้งได้" };
  if (v <= 25) return { key: "green", label: "ดี", advice: "ทำกิจกรรมกลางแจ้งได้ตามปกติ" };
  if (v <= 37.5) return { key: "yellow", label: "ปานกลาง", advice: "ใครแพ้ฝุ่นง่าย ลดเวลาอยู่กลางแจ้ง" };
  if (v <= 75) return { key: "orange", label: "เริ่มมีผลต่อสุขภาพ", advice: "ใส่หน้ากาก ลดกิจกรรมกลางแจ้ง" };
  return { key: "red", label: "มีผลต่อสุขภาพ", advice: "ใส่หน้ากาก N95 เลี่ยงกิจกรรมกลางแจ้ง" };
}

export type AirReading = {
  pm25: number;
  measuredAt: string; // "YYYY-MM-DD HH:MM" เวลาไทย
  stations: { name: string; km: number; pm25: number }[];
};

type Station = {
  nameTH: string;
  lat: string;
  long: string;
  AQILast?: { date?: string; time?: string; PM25?: { value?: string } };
};

function km(lat: number, lon: number) {
  return Math.hypot((lat - SCHOOL_LOCATION.lat) * 111, (lon - SCHOOL_LOCATION.lon) * 108);
}

/** เฉลี่ยจากสถานีในรัศมี 15 กม. ที่มีค่าล่าสุดใหม่ที่สุด (ไม่เกิน 3 สถานี) */
export function summarizeStations(stations: Station[]): AirReading | null {
  const rows = stations
    .map((s) => ({
      name: s.nameTH.trim(),
      km: km(Number(s.lat), Number(s.long)),
      pm25: Number(s.AQILast?.PM25?.value),
      at: `${s.AQILast?.date ?? ""} ${s.AQILast?.time ?? ""}`.trim(),
    }))
    .filter((r) => r.km <= 15 && Number.isFinite(r.pm25) && r.pm25 >= 0 && r.at.length >= 16);
  if (rows.length === 0) return null;
  const newest = rows.reduce((m, r) => (r.at > m ? r.at : m), "");
  const t = (at: string) => Date.parse(at.replace(" ", "T") + ":00+07:00");
  // สถานีที่ใกล้ที่สุด 3 แห่ง ที่ค่าล่าสุดช้ากว่าสถานีใหม่สุดไม่เกิน 2 ชม.
  const fresh = rows
    .filter((r) => t(newest) - t(r.at) <= 2 * 3_600_000)
    .sort((a, b) => a.km - b.km)
    .slice(0, 3);
  const pm25 = Math.round((fresh.reduce((s, r) => s + r.pm25, 0) / fresh.length) * 10) / 10;
  return {
    pm25,
    measuredAt: newest,
    stations: fresh.map((r) => ({ name: r.name, km: Math.round(r.km * 10) / 10, pm25: r.pm25 })),
  };
}
