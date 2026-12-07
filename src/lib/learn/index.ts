// รวมหลักสูตรทุกวิชา + สร้างควิซ 10 ข้อที่ไม่ซ้ำเดิม + เก็บคะแนนดีที่สุดในเครื่อง
import { ENG } from "./eng";
import { MATH } from "./math";
import { SCI } from "./sci";
import { SOCIAL, THAI } from "./thai";
import type { Course, Q, SubjectId, Unit } from "./types";

export type { Course, Q, SubjectId, Unit };

export const COURSES: Course[] = [...MATH, ...SCI, ...THAI, ...SOCIAL, ...ENG];

export const SUBJECTS: { id: SubjectId; name: string; art: "math" | "sci" | "thai" | "social" | "eng" }[] = [
  { id: "math", name: "คณิตศาสตร์", art: "math" },
  { id: "sci", name: "วิทยาศาสตร์", art: "sci" },
  { id: "thai", name: "ภาษาไทย", art: "thai" },
  { id: "social", name: "สังคมศึกษา", art: "social" },
  { id: "eng", name: "ภาษาอังกฤษ", art: "eng" },
];

export function course(subject: SubjectId, grade: number, term: 1 | 2) {
  return COURSES.find((c) => c.subject === subject && c.grade === grade && c.term === term) ?? null;
}

function shuffle<T>(xs: T[]): T[] {
  const a = [...xs];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

export type QuizItem = Q & { choices: string[]; unit: string };

/** ควิซ 10 ข้อ: หน่วยคณิตสุ่มตัวเลขใหม่ทุกข้อ หน่วยอื่นสุ่มข้อจากคลังของหน่วยนั้นก่อน แล้วเติมจากหน่วยอื่นในชั้นเดียวกัน · สลับตัวเลือกทุกครั้ง */
export function makeQuiz(subject: SubjectId, grade: number, unitId: string, n = 10): QuizItem[] {
  const all = COURSES.filter((c) => c.subject === subject && c.grade === grade).flatMap((c) => c.units);
  const unit = all.find((u) => u.id === unitId);
  if (!unit) return [];
  const out: QuizItem[] = [];
  const seen = new Set<string>();
  const add = (q: Q, u: Unit) => {
    const key = q.q + q.a;
    if (seen.has(key) || out.length >= n) return;
    seen.add(key);
    out.push({ ...q, unit: u.title, choices: shuffle([q.a, ...q.wrong.slice(0, 3)]) });
  };
  if (unit.gen) {
    for (let tries = 0; out.length < n && tries < 200; tries++) add(unit.gen(), unit);
  }
  for (const q of shuffle(unit.bank ?? [])) add(q, unit);
  // เติมจากหน่วยอื่นของชั้นเดียวกัน (หน่วยที่สุ่มตัวเลขได้ก่อน)
  const others = shuffle(all.filter((x) => x.id !== unit.id));
  for (const take of [2, 99]) {
    for (const u of others) {
      if (out.length >= n) break;
      if (u.gen) for (let k = 0; k < take && k < 6; k++) add(u.gen(), u);
      for (const q of shuffle(u.bank ?? []).slice(0, take)) add(q, u);
    }
  }
  return shuffle(out).slice(0, n);
}

const BEST_KEY = "kanarat-learn-best";
export function bestScores(): Record<string, number> {
  try {
    return JSON.parse(localStorage.getItem(BEST_KEY) ?? "{}");
  } catch {
    return {};
  }
}
export function saveBest(unitId: string, score: number) {
  const all = bestScores();
  if ((all[unitId] ?? -1) < score) {
    all[unitId] = score;
    localStorage.setItem(BEST_KEY, JSON.stringify(all));
  }
}
