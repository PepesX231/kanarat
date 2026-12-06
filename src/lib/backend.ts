"use client";

import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { addDays, todayBangkok } from "./dates";
import {
  SCHOOL_DOMAIN,
  type FerryReport,
  type FerryStatus,
  type NewTask,
  type Profile,
  type Task,
} from "./types";

export type AuthUser = { id: string; email: string; name: string };

export interface Backend {
  mode: "demo" | "live";
  getUser(): Promise<AuthUser | null>;
  onAuthChange(cb: () => void): () => void;
  signIn(): Promise<void>;
  signOut(): Promise<void>;
  getOrCreateProfile(user: AuthUser): Promise<Profile>;
  setClassroom(userId: string, classroom: string): Promise<void>;
  listTasks(classroom: string, fromDate: string): Promise<Task[]>;
  addTask(classroom: string, task: NewTask): Promise<void>;
  deleteTask(id: string): Promise<void>;
  setConfirm(taskId: string, on: boolean): Promise<void>;
  setDone(taskId: string, on: boolean): Promise<void>;
  listFerry(sinceIso: string): Promise<FerryReport[]>;
  addFerry(status: FerryStatus, note: string): Promise<void>;
}

/* ------------------------------------------------------------------ */
/* Live: Supabase (ข้อมูลกลาง, สิทธิ์ถูกบังคับที่ฐานข้อมูลด้วย RLS)        */
/* ------------------------------------------------------------------ */

function friendlyError(error: { message: string; code?: string } | null): Error | null {
  if (!error) return null;
  if (error.code === "42501" || /row-level security/i.test(error.message)) {
    return new Error("ทำไม่ได้: อาจส่งถี่เกินไป หรือบัญชีนี้ไม่มีสิทธิ์");
  }
  return new Error(error.message);
}

class SupabaseBackend implements Backend {
  mode = "live" as const;
  constructor(private sb: SupabaseClient) {}

  async getUser(): Promise<AuthUser | null> {
    const { data } = await this.sb.auth.getSession();
    const u = data.session?.user;
    if (!u) return null;
    const meta = u.user_metadata ?? {};
    return {
      id: u.id,
      email: u.email ?? "",
      name: (meta.full_name as string) || (meta.name as string) || (u.email ?? "").split("@")[0],
    };
  }

  onAuthChange(cb: () => void) {
    const { data } = this.sb.auth.onAuthStateChange(() => cb());
    return () => data.subscription.unsubscribe();
  }

  async signIn() {
    const { error } = await this.sb.auth.signInWithOAuth({
      provider: "google",
      options: {
        redirectTo: window.location.origin,
        // hd = บอก Google ให้แสดงเฉพาะบัญชีโรงเรียน (ฐานข้อมูลยังตรวจซ้ำอีกชั้น)
        queryParams: { hd: SCHOOL_DOMAIN, prompt: "select_account" },
      },
    });
    if (error) throw friendlyError(error);
  }

  async signOut() {
    await this.sb.auth.signOut();
  }

  async getOrCreateProfile(user: AuthUser): Promise<Profile> {
    const { data, error } = await this.sb
      .from("profiles")
      .select("id, email, display_name, classroom")
      .eq("id", user.id)
      .maybeSingle();
    if (error) throw friendlyError(error);
    if (data) return data as Profile;
    const fresh = { id: user.id, email: user.email, display_name: user.name, classroom: null };
    const ins = await this.sb.from("profiles").insert(fresh);
    if (ins.error) throw friendlyError(ins.error);
    return fresh;
  }

  async setClassroom(userId: string, classroom: string) {
    const { error } = await this.sb.from("profiles").update({ classroom }).eq("id", userId);
    if (error) throw friendlyError(error);
  }

  async listTasks(classroom: string, fromDate: string): Promise<Task[]> {
    const me = (await this.getUser())?.id;
    const { data, error } = await this.sb
      .from("tasks")
      .select(
        "id, classroom, kind, subject, title, details, due_date, created_by, created_at, author:profiles(display_name), task_confirms(user_id), task_done(user_id)",
      )
      .eq("classroom", classroom)
      .gte("due_date", fromDate)
      .order("due_date", { ascending: true })
      .order("created_at", { ascending: true });
    if (error) throw friendlyError(error);
    type Row = Omit<Task, "created_by_name" | "confirm_count" | "confirmed_by_me" | "done_by_me"> & {
      author: { display_name: string } | { display_name: string }[] | null;
      task_confirms: { user_id: string }[];
      task_done: { user_id: string }[];
    };
    return ((data ?? []) as unknown as Row[]).map((r) => {
      const author = Array.isArray(r.author) ? r.author[0] : r.author;
      return {
        id: r.id,
        classroom: r.classroom,
        kind: r.kind,
        subject: r.subject,
        title: r.title,
        details: r.details,
        due_date: r.due_date,
        created_by: r.created_by,
        created_at: r.created_at,
        created_by_name: author?.display_name ?? null,
        confirm_count: r.task_confirms.length,
        confirmed_by_me: r.task_confirms.some((c) => c.user_id === me),
        done_by_me: r.task_done.some((c) => c.user_id === me),
      };
    });
  }

  async addTask(classroom: string, task: NewTask) {
    const { error } = await this.sb.from("tasks").insert({
      classroom,
      kind: task.kind,
      subject: task.subject.trim(),
      title: task.title.trim(),
      details: task.details.trim() || null,
      due_date: task.due_date,
    });
    if (error) throw friendlyError(error);
  }

  async deleteTask(id: string) {
    const { error } = await this.sb.from("tasks").delete().eq("id", id);
    if (error) throw friendlyError(error);
  }

  private async toggle(table: "task_confirms" | "task_done", taskId: string, on: boolean) {
    const me = (await this.getUser())?.id;
    if (!me) return;
    const res = on
      ? await this.sb.from(table).upsert({ task_id: taskId, user_id: me })
      : await this.sb.from(table).delete().eq("task_id", taskId).eq("user_id", me);
    if (res.error) throw friendlyError(res.error);
  }

  setConfirm(taskId: string, on: boolean) {
    return this.toggle("task_confirms", taskId, on);
  }

  setDone(taskId: string, on: boolean) {
    return this.toggle("task_done", taskId, on);
  }

  async listFerry(sinceIso: string): Promise<FerryReport[]> {
    const { data, error } = await this.sb
      .from("ferry_reports")
      .select("id, status, note, created_at")
      .gte("created_at", sinceIso)
      .order("created_at", { ascending: false })
      .limit(50);
    if (error) throw friendlyError(error);
    return (data ?? []) as FerryReport[];
  }

  async addFerry(status: FerryStatus, note: string) {
    const { error } = await this.sb
      .from("ferry_reports")
      .insert({ status, note: note.trim() || null });
    if (error) throw friendlyError(error);
  }
}

/* ------------------------------------------------------------------ */
/* Demo: เก็บในเบราว์เซอร์เครื่องนี้เท่านั้น ใช้ทดลองก่อนต่อ Supabase        */
/* ------------------------------------------------------------------ */

type DemoDb = {
  signedIn: boolean;
  profile: Profile;
  tasks: (Omit<Task, "confirm_count" | "confirmed_by_me" | "done_by_me"> & {
    confirms: string[];
    done: string[];
  })[];
  ferry: FerryReport[];
};

const DEMO_KEY = "kanarat-hub-demo-v1";
const DEMO_USER: AuthUser = { id: "demo-user", email: "demo@" + SCHOOL_DOMAIN, name: "นักเรียนทดลอง" };

function seedDemo(): DemoDb {
  const today = todayBangkok();
  const now = Date.now();
  const mk = (
    i: number,
    kind: Task["kind"],
    subject: string,
    title: string,
    dueOffset: number,
    confirms: number,
  ) => ({
    id: "seed-" + i,
    classroom: "4/3",
    kind,
    subject,
    title,
    details: null,
    due_date: addDays(today, dueOffset),
    created_by: "friend-" + i,
    created_by_name: ["มิว", "ต้นกล้า", "ฟ้า", "บอส"][i % 4],
    created_at: new Date(now - i * 3_600_000).toISOString(),
    confirms: Array.from({ length: confirms }, (_, k) => "friend-c" + k),
    done: [],
  });
  return {
    signedIn: false,
    profile: { id: DEMO_USER.id, email: DEMO_USER.email, display_name: DEMO_USER.name, classroom: null },
    tasks: [
      mk(1, "homework", "คณิตศาสตร์", "แบบฝึกหัด 3.2 ข้อ 1-15", 1, 4),
      mk(2, "exam", "ภาษาอังกฤษ", "สอบเก็บคะแนน Unit 5", 3, 7),
      mk(3, "homework", "ฟิสิกส์", "รายงานการทดลองลูกตุ้ม", 6, 2),
      mk(4, "event", "แนะแนว", "ส่งแบบสำรวจความสนใจ", 0, 1),
    ],
    ferry: [
      { id: "f1", status: "queue", note: "ฝั่งวัดคนเยอะ", created_at: new Date(now - 6 * 60_000).toISOString() },
      { id: "f2", status: "normal", note: null, created_at: new Date(now - 25 * 60_000).toISOString() },
    ],
  };
}

class DemoBackend implements Backend {
  mode = "demo" as const;
  private listeners = new Set<() => void>();

  private load(): DemoDb {
    try {
      const raw = localStorage.getItem(DEMO_KEY);
      if (raw) return JSON.parse(raw) as DemoDb;
    } catch {
      /* ข้อมูลเสีย: เริ่มใหม่ */
    }
    const db = seedDemo();
    this.save(db);
    return db;
  }

  private save(db: DemoDb) {
    localStorage.setItem(DEMO_KEY, JSON.stringify(db));
  }

  private emit() {
    this.listeners.forEach((l) => l());
  }

  async getUser() {
    return this.load().signedIn ? DEMO_USER : null;
  }

  onAuthChange(cb: () => void) {
    this.listeners.add(cb);
    return () => {
      this.listeners.delete(cb);
    };
  }

  async signIn() {
    const db = this.load();
    db.signedIn = true;
    this.save(db);
    this.emit();
  }

  async signOut() {
    const db = this.load();
    db.signedIn = false;
    this.save(db);
    this.emit();
  }

  async getOrCreateProfile() {
    return this.load().profile;
  }

  async setClassroom(_userId: string, classroom: string) {
    const db = this.load();
    db.profile.classroom = classroom;
    // ให้ห้องใหม่มีตัวอย่างดูด้วย
    if (!db.tasks.some((t) => t.classroom === classroom)) {
      db.tasks.push(...seedDemo().tasks.map((t) => ({ ...t, id: t.id + "-" + classroom, classroom })));
    }
    this.save(db);
  }

  async listTasks(classroom: string, fromDate: string): Promise<Task[]> {
    return this.load()
      .tasks.filter((t) => t.classroom === classroom && t.due_date >= fromDate)
      .sort((a, b) => a.due_date.localeCompare(b.due_date) || a.created_at.localeCompare(b.created_at))
      .map(({ confirms, done, ...t }) => ({
        ...t,
        confirm_count: confirms.length,
        confirmed_by_me: confirms.includes(DEMO_USER.id),
        done_by_me: done.includes(DEMO_USER.id),
      }));
  }

  async addTask(classroom: string, task: NewTask) {
    const db = this.load();
    db.tasks.push({
      id: crypto.randomUUID(),
      classroom,
      kind: task.kind,
      subject: task.subject.trim(),
      title: task.title.trim(),
      details: task.details.trim() || null,
      due_date: task.due_date,
      created_by: DEMO_USER.id,
      created_by_name: DEMO_USER.name,
      created_at: new Date().toISOString(),
      confirms: [],
      done: [],
    });
    this.save(db);
  }

  async deleteTask(id: string) {
    const db = this.load();
    db.tasks = db.tasks.filter((t) => !(t.id === id && t.created_by === DEMO_USER.id));
    this.save(db);
  }

  private toggle(key: "confirms" | "done", taskId: string, on: boolean) {
    const db = this.load();
    const t = db.tasks.find((x) => x.id === taskId);
    if (!t) return;
    t[key] = t[key].filter((u) => u !== DEMO_USER.id);
    if (on) t[key].push(DEMO_USER.id);
    this.save(db);
  }

  async setConfirm(taskId: string, on: boolean) {
    this.toggle("confirms", taskId, on);
  }

  async setDone(taskId: string, on: boolean) {
    this.toggle("done", taskId, on);
  }

  async listFerry(sinceIso: string) {
    return this.load()
      .ferry.filter((f) => f.created_at >= sinceIso)
      .sort((a, b) => b.created_at.localeCompare(a.created_at));
  }

  async addFerry(status: FerryStatus, note: string) {
    const db = this.load();
    db.ferry.unshift({ id: crypto.randomUUID(), status, note: note.trim() || null, created_at: new Date().toISOString() });
    this.save(db);
  }
}

let instance: Backend | null = null;

export function getBackend(): Backend {
  if (instance) return instance;
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  instance =
    url && key
      ? new SupabaseBackend(
          createClient(url, key, {
            auth: { flowType: "pkce", persistSession: true, detectSessionInUrl: true },
          }),
        )
      : new DemoBackend();
  return instance;
}
