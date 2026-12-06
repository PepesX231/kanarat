// พยากรณ์อากาศที่โรงเรียน (Open-Meteo ฟรี ไม่ต้องใช้คีย์) + ฤดูตามปฏิทินกรมอุตุนิยมวิทยา

export type Hour = { time: string; rain: number; mm: number; temp: number; feels: number; uv: number; code: number };
export type Forecast = { hours: Hour[]; fetchedAt: string };

/** ฤดูกาลของไทยตามที่กรมอุตุนิยมวิทยาใช้ (วันเริ่มจริงประกาศทุกปี ใช้วันปกติ) */
export function thaiSeason(month: number, day: number) {
  const md = month * 100 + day;
  if (md >= 216 && md <= 515)
    return { name: "ฤดูร้อน", icon: "☀️", tip: "แดดแรงและร้อนจัดช่วงบ่าย ดื่มน้ำบ่อย ๆ อาจมีพายุฤดูร้อนตอนเย็น" };
  if (md >= 516 && md <= 1015)
    return { name: "ฤดูฝน", icon: "🌧️", tip: "ฝนมักตกช่วงบ่าย-เย็น ตรงกับเวลาเลิกเรียน และน้ำในแม่น้ำขึ้นสูงช่วง ก.ย.-ต.ค." };
  return { name: "ฤดูหนาว", icon: "🌤️", tip: "อากาศแห้ง เช้าเย็นสบาย ระวังฝุ่น PM2.5 สูงขึ้นช่วงนี้" };
}

/** เกณฑ์ดัชนีความร้อน (รู้สึกเหมือน) ของกรมควบคุมโรค */
export function heatLevel(feels: number) {
  if (feels >= 52) return { label: "อันตรายมาก", tone: "text-rose-700" };
  if (feels >= 42) return { label: "อันตราย", tone: "text-rose-600" };
  if (feels >= 33) return { label: "เฝ้าระวัง", tone: "text-orange-600" };
  if (feels >= 27) return { label: "ร้อน", tone: "text-amber-600" };
  return { label: "สบาย", tone: "text-emerald-700" };
}

export type UmbrellaAdvice = { level: 0 | 1 | 2; title: string; detail: string };

/** ดูช่วงเดินทางไป-กลับ และช่วงอยู่โรงเรียน */
export function umbrellaAdvice(hours: Hour[], homeAt: number): UmbrellaAdvice {
  const at = (h: Hour) => Number(h.time.slice(11, 13));
  const win = (from: number, to: number) => hours.filter((h) => at(h) >= from && at(h) < to);
  const max = (hs: Hour[]) => hs.reduce((m, h) => Math.max(m, h.rain), 0);
  const morning = max(win(6, 8));
  const school = max(win(8, homeAt));
  const home = max(win(homeAt, homeAt + 2));
  const peak = hours.filter((h) => at(h) >= 6 && at(h) < homeAt + 2).sort((a, b) => b.rain - a.rain)[0];
  const top = Math.max(morning, school, home);
  const when = peak ? `ราว ${at(peak)}.00 น.` : "";
  if (top >= 50) {
    const part = home >= 50 ? "ตอนเลิกเรียน" : morning >= 50 ? "ตอนเช้า" : "ระหว่างวัน";
    return { level: 2, title: "พกร่มไปด้วย ☔", detail: `มีโอกาสฝนตก ${top}% ${part} (${when})` };
  }
  if (top >= 30) return { level: 1, title: "พกร่มพับไว้เผื่อ 🌂", detail: `โอกาสฝนตกสูงสุด ${top}% ${when}` };
  return { level: 0, title: "ไม่ต้องพกร่ม", detail: `โอกาสฝนตกไม่เกิน ${top}% ทั้งวัน` };
}

export const WEATHER_ICON: Record<number, string> = {
  0: "☀️", 1: "🌤️", 2: "⛅", 3: "☁️", 45: "🌫️", 48: "🌫️",
  51: "🌦️", 53: "🌦️", 55: "🌧️", 61: "🌦️", 63: "🌧️", 65: "🌧️", 80: "🌦️", 81: "🌧️", 82: "⛈️", 95: "⛈️", 96: "⛈️", 99: "⛈️",
};
