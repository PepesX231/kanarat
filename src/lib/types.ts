export const SCHOOL_DOMAIN = "kanarat.ac.th";

export type TaskKind = "homework" | "exam" | "event";

export const TASK_KIND_LABEL: Record<TaskKind, string> = {
  homework: "การบ้าน",
  exam: "สอบ",
  event: "กิจกรรม",
};

export type Task = {
  id: string;
  classroom: string;
  kind: TaskKind;
  subject: string;
  title: string;
  details: string | null;
  due_date: string; // YYYY-MM-DD (เวลาไทย)
  created_by: string;
  created_by_name: string | null;
  created_at: string;
  confirm_count: number;
  confirmed_by_me: boolean;
  done_by_me: boolean;
};

export type NewTask = {
  kind: TaskKind;
  subject: string;
  title: string;
  details: string;
  due_date: string;
};

export type FerryStatus = "normal" | "queue" | "stopped" | "flood";

export const FERRY_LABEL: Record<FerryStatus, { text: string; emoji: string; tone: string }> = {
  normal: { text: "เรือปกติ", emoji: "🟢", tone: "bg-emerald-50 text-emerald-800 border-emerald-200" },
  queue: { text: "คิวยาว รอนาน", emoji: "🟡", tone: "bg-amber-50 text-amber-800 border-amber-200" },
  stopped: { text: "เรือไม่มา / หยุดวิ่ง", emoji: "🔴", tone: "bg-rose-50 text-rose-800 border-rose-200" },
  flood: { text: "น้ำขึ้น / ทางเข้าท่วม", emoji: "🌊", tone: "bg-sky-50 text-sky-800 border-sky-200" },
};

export type FerryReport = {
  id: string;
  status: FerryStatus;
  note: string | null;
  created_at: string;
};

export type Profile = {
  id: string;
  email: string;
  display_name: string;
  classroom: string | null;
};

/** ห้องเรียนแบบ "4/3" : ชั้น 1-6 / ห้อง 1-20 */
export function isValidClassroom(value: string): boolean {
  const m = /^([1-6])\/([0-9]{1,2})$/.exec(value);
  if (!m) return false;
  const room = Number(m[2]);
  return room >= 1 && room <= 20;
}

export function isSchoolEmail(email: string | null | undefined): boolean {
  return !!email && email.toLowerCase().endsWith("@" + SCHOOL_DOMAIN);
}
