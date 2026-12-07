// โครงสร้างบทเรียน: ชั้น → เทอม → วิชา → หน่วย (บทสรุป + ควิซ)

export type SubjectId = "math" | "sci" | "thai" | "social" | "eng";

/** ข้อสอบ 1 ข้อ: คำตอบที่ถูก + ตัวลวง 3 ตัว + เฉลยสั้น ๆ */
export type Q = { q: string; a: string; wrong: string[]; why?: string };

export type Unit = {
  id: string;
  title: string;
  /** สรุปเนื้อหาเป็นข้อ ๆ */
  points: string[];
  /** ตัวอย่างแสดงวิธีคิด */
  example?: { q: string; steps: string[] };
  /** ตัวสร้างโจทย์ใหม่ทุกครั้ง (คณิต) */
  gen?: () => Q;
  /** คลังข้อสอบ (วิชาอื่น) */
  bank?: Q[];
};

export type Course = { subject: SubjectId; grade: number; term: 1 | 2; units: Unit[] };

/** เขียนข้อสอบแบบย่อ: [คำถาม, คำตอบ, ตัวลวง, ตัวลวง, ตัวลวง, เฉลย?] */
export type QT = [string, string, string, string, string, string?];
export const qs = (rows: QT[]): Q[] => rows.map(([q, a, w1, w2, w3, why]) => ({ q, a, wrong: [w1, w2, w3], why }));
