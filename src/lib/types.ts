export const SCHOOL_DOMAIN = "kanarat.ac.th";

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

export function isSchoolEmail(email: string | null | undefined): boolean {
  return !!email && email.toLowerCase().endsWith("@" + SCHOOL_DOMAIN);
}

export type ChatRoom = {
  id: string;
  name: string;
  topic: string | null;
  kind: "school" | "public" | "private";
  invite_code: string | null;
  created_by: string | null;
};

export type ChatMessage = {
  id: number;
  room_id: string;
  user_id: string;
  author_name: string;
  body: string;
  created_at: string;
  kind?: "text" | "image" | "voice";
  /** ที่อยู่ไฟล์ใน Storage: <room_id>/<uuid>.<ext> */
  media?: string | null;
  /** ความดังของเสียง 0-9a-z ทีละช่วง */
  wave?: string | null;
  duration?: number | null;
};

export type ChatRead = { user_id: string; last_id: number };