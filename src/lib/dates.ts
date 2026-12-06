const TZ = "Asia/Bangkok";

/** วันที่วันนี้ตามเวลาไทย รูปแบบ YYYY-MM-DD */
export function todayBangkok(now: Date = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: TZ }).format(now);
}

export function addDays(isoDate: string, days: number): string {
  const [y, m, d] = isoDate.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + days));
  return dt.toISOString().slice(0, 10);
}

export function daysBetween(fromIso: string, toIso: string): number {
  const a = Date.parse(fromIso + "T00:00:00Z");
  const b = Date.parse(toIso + "T00:00:00Z");
  return Math.round((b - a) / 86_400_000);
}

/** "วันนี้", "พรุ่งนี้", "อีก 3 วัน", "เลยมา 2 วัน" */
export function relativeDueLabel(dueIso: string, today: string = todayBangkok()): string {
  const diff = daysBetween(today, dueIso);
  if (diff === 0) return "วันนี้";
  if (diff === 1) return "พรุ่งนี้";
  if (diff > 1) return `อีก ${diff} วัน`;
  return `เลยมา ${-diff} วัน`;
}

/** "จ. 8 ธ.ค." */
export function shortThaiDate(isoDate: string): string {
  const [y, m, d] = isoDate.split("-").map(Number);
  return new Intl.DateTimeFormat("th-TH", {
    weekday: "short",
    day: "numeric",
    month: "short",
    timeZone: "UTC",
  }).format(new Date(Date.UTC(y, m - 1, d)));
}

/** "5 นาทีที่แล้ว" */
export function minutesAgoLabel(isoTimestamp: string, now: number = Date.now()): string {
  const mins = Math.max(0, Math.floor((now - Date.parse(isoTimestamp)) / 60_000));
  if (mins < 1) return "เมื่อกี้";
  if (mins < 60) return `${mins} นาทีที่แล้ว`;
  const hours = Math.floor(mins / 60);
  return `${hours} ชม.ที่แล้ว`;
}
