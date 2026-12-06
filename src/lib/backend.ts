"use client";

import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { SCHOOL_DOMAIN, type FerryReport, type FerryStatus } from "./types";

export type AuthUser = { id: string; email: string; name: string };

/** ส่วนที่ต้องใช้ฐานข้อมูลกลาง: มีแค่รายงานสถานะเรือ (ตารางเรียน/ฝุ่น ดึงอัตโนมัติ) */
export interface Backend {
  mode: "demo" | "live";
  getUser(): Promise<AuthUser | null>;
  onAuthChange(cb: () => void): () => void;
  signIn(): Promise<void>;
  signOut(): Promise<void>;
  listFerry(sinceIso: string): Promise<FerryReport[]>;
  addFerry(status: FerryStatus, note: string): Promise<void>;
}

function friendlyError(error: { message: string; code?: string } | null): Error | null {
  if (!error) return null;
  if (error.code === "42501" || /row-level security/i.test(error.message)) {
    return new Error("แจ้งได้ 5 นาทีครั้งเดียว และต้องใช้อีเมลโรงเรียน");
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
        queryParams: { hd: SCHOOL_DOMAIN, prompt: "select_account" },
      },
    });
    if (error) throw friendlyError(error);
  }

  async signOut() {
    await this.sb.auth.signOut();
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
    const { error } = await this.sb.from("ferry_reports").insert({ status, note: note.trim() || null });
    if (error) throw friendlyError(error);
  }
}

/* โหมดทดลอง: เก็บในเบราว์เซอร์เครื่องนี้ ใช้ดูหน้าตาก่อนต่อ Supabase */
const DEMO_KEY = "kanarat-hub-demo-v2";
const DEMO_USER: AuthUser = { id: "demo-user", email: "demo@" + SCHOOL_DOMAIN, name: "นักเรียนทดลอง" };
type DemoDb = { signedIn: boolean; ferry: FerryReport[]; lastReport?: number };

class DemoBackend implements Backend {
  mode = "demo" as const;
  private listeners = new Set<() => void>();

  private load(): DemoDb {
    try {
      const raw = localStorage.getItem(DEMO_KEY);
      if (raw) return JSON.parse(raw) as DemoDb;
    } catch {
      /* เริ่มใหม่ */
    }
    const now = Date.now();
    const db: DemoDb = {
      signedIn: false,
      ferry: [
        { id: "f1", status: "queue", note: "ฝั่งตรงข้ามคนเยอะ", created_at: new Date(now - 6 * 60_000).toISOString() },
        { id: "f2", status: "queue", note: null, created_at: new Date(now - 14 * 60_000).toISOString() },
      ],
    };
    this.save(db);
    return db;
  }

  private save(db: DemoDb) {
    localStorage.setItem(DEMO_KEY, JSON.stringify(db));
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

  private setSignedIn(v: boolean) {
    const db = this.load();
    db.signedIn = v;
    this.save(db);
    this.listeners.forEach((l) => l());
  }

  async signIn() {
    this.setSignedIn(true);
  }

  async signOut() {
    this.setSignedIn(false);
  }

  async listFerry(sinceIso: string) {
    return this.load()
      .ferry.filter((f) => f.created_at >= sinceIso)
      .sort((a, b) => b.created_at.localeCompare(a.created_at));
  }

  async addFerry(status: FerryStatus, note: string) {
    const db = this.load();
    if (db.lastReport && Date.now() - db.lastReport < 5 * 60_000) {
      throw new Error("แจ้งได้ 5 นาทีครั้งเดียว และต้องใช้อีเมลโรงเรียน");
    }
    db.ferry.unshift({ id: crypto.randomUUID(), status, note: note.trim() || null, created_at: new Date().toISOString() });
    db.lastReport = Date.now();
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
      ? new SupabaseBackend(createClient(url, key, { auth: { flowType: "pkce", persistSession: true, detectSessionInUrl: true } }))
      : new DemoBackend();
  return instance;
}
