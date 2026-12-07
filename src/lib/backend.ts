"use client";

import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { SCHOOL_DOMAIN, type ChatMessage, type ChatRead, type ChatRoom, type FerryReport, type FerryStatus } from "./types";
import { cleanDraft, emptyProfile, type Profile, type ProfileDraft } from "./profile";

export type AuthUser = { id: string; email: string; name: string; photo: string | null };
export type FeedbackKind = "bug" | "idea" | "other";

/** ส่วนที่ต้องใช้ฐานข้อมูลกลาง: รายงานสถานะเรือ + แชท (ตารางเรียน/ฝุ่น/อากาศ ดึงอัตโนมัติ) */
export interface Backend {
  mode: "demo" | "live";
  getUser(): Promise<AuthUser | null>;
  onAuthChange(cb: () => void): () => void;
  signIn(): Promise<void>;
  signOut(): Promise<void>;
  listFerry(sinceIso: string): Promise<FerryReport[]>;
  addFerry(status: FerryStatus, note: string): Promise<void>;
  listRooms(): Promise<ChatRoom[]>;
  createRoom(name: string, topic: string, isPrivate: boolean): Promise<string>;
  joinRoom(code: string): Promise<string>;
  leaveRoom(roomId: string): Promise<void>;
  listMessages(roomId: string): Promise<ChatMessage[]>;
  sendMessage(roomId: string, body: string): Promise<void>;
  deleteMessage(id: number): Promise<void>;
  reportMessage(id: number): Promise<void>;
  /** ข้อความใหม่แบบเรียลไทม์ คืนฟังก์ชันเลิกฟัง */
  subscribeRoom(roomId: string, onMessage: (m: ChatMessage) => void): () => void;
  /** ส่งรูป/เสียง: อัปไฟล์แล้วส่งข้อความชี้ไปที่ไฟล์ */
  sendMedia(roomId: string, kind: "image" | "voice", file: Blob, ext: string, extra?: { duration?: number; wave?: string }): Promise<void>;
  /** ลิงก์ชั่วคราวของไฟล์ (ไฟล์ไม่สาธารณะ) */
  mediaUrls(paths: string[]): Promise<Record<string, string>>;
  markRead(roomId: string, lastId: number): Promise<void>;
  listReads(roomId: string): Promise<ChatRead[]>;
  subscribeReads(roomId: string, onRead: (r: ChatRead) => void): () => void;
  /** โปรไฟล์ของหลายคน (ใช้แสดงรูป/ชื่อในแชท) */
  getProfiles(ids: string[]): Promise<Profile[]>;
  /** โปรไฟล์ของเรา (ยังไม่เคยตั้ง = ค่าเริ่มต้นจากบัญชี Google) */
  getMyProfile(): Promise<Profile | null>;
  saveProfile(d: ProfileDraft): Promise<void>;
  sendFeedback(kind: FeedbackKind, body: string, contact: string): Promise<void>;
  /** เปิด/ปิดแจ้งเตือนของเครื่องนี้ */
  pushSubscribe(endpoint: string, p256dh: string, auth: string): Promise<void>;
  pushUnsubscribe(endpoint: string): Promise<void>;
}

function friendlyError(error: { message: string; code?: string } | null): Error | null {
  if (!error) return null;
  if (error.code === "42501" || /row-level security/i.test(error.message)) {
    return new Error("ทำไม่ได้ตอนนี้: ต้องใช้อีเมลโรงเรียน และอย่าส่งถี่เกินไป");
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
      photo: ((meta.avatar_url as string) || (meta.picture as string) || null) ?? null,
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

  async listRooms() {
    const { data, error } = await this.sb
      .from("chat_rooms")
      .select("id, name, topic, kind, invite_code, created_by")
      .order("created_at", { ascending: true })
      .limit(200);
    if (error) throw friendlyError(error);
    return (data ?? []) as ChatRoom[];
  }

  async createRoom(name: string, topic: string, isPrivate: boolean) {
    const { data, error } = await this.sb.rpc("create_room", { room_name: name, room_topic: topic, is_private: isPrivate });
    if (error) throw friendlyError(error);
    return (data as { id: string }[])[0].id;
  }

  async joinRoom(code: string) {
    const { data, error } = await this.sb.rpc("join_room", { code });
    if (error) throw friendlyError(error);
    return data as string;
  }

  async leaveRoom(roomId: string) {
    const u = await this.getUser();
    const { error } = await this.sb.from("chat_members").delete().eq("room_id", roomId).eq("user_id", u?.id ?? "");
    if (error) throw friendlyError(error);
  }

  async listMessages(roomId: string) {
    const { data, error } = await this.sb
      .from("chat_messages")
      .select("id, room_id, user_id, author_name, body, created_at, kind, media, wave, duration")
      .eq("room_id", roomId)
      .order("id", { ascending: false })
      .limit(60);
    if (error) throw friendlyError(error);
    return ((data ?? []) as ChatMessage[]).reverse();
  }

  async sendMessage(roomId: string, body: string) {
    const { error } = await this.sb.from("chat_messages").insert({ room_id: roomId, body: body.trim() });
    if (error) throw friendlyError(error);
  }

  async sendMedia(roomId: string, kind: "image" | "voice", file: Blob, ext: string, extra: { duration?: number; wave?: string } = {}) {
    const path = `${roomId}/${crypto.randomUUID()}.${ext}`;
    const up = await this.sb.storage.from("chat").upload(path, file, { contentType: file.type.split(";")[0] || undefined, upsert: false });
    if (up.error) throw new Error("อัปโหลดไม่ได้ ลองใหม่อีกที");
    const { error } = await this.sb.from("chat_messages").insert({
      room_id: roomId, body: "", kind, media: path,
      duration: kind === "voice" ? Math.max(1, Math.min(60, Math.round(extra.duration ?? 1))) : null,
      wave: kind === "voice" ? extra.wave || null : null,
    });
    if (error) throw friendlyError(error);
  }

  async mediaUrls(paths: string[]) {
    const want = [...new Set(paths)].filter(Boolean);
    if (!want.length) return {};
    const { data } = await this.sb.storage.from("chat").createSignedUrls(want, 60 * 60 * 6);
    return Object.fromEntries((data ?? []).filter((d) => d.signedUrl && d.path).map((d) => [d.path!, d.signedUrl as string]));
  }

  async markRead(roomId: string, lastId: number) {
    await this.sb.rpc("mark_read", { p_room: roomId, p_last: lastId });
  }

  async listReads(roomId: string) {
    const { data } = await this.sb.from("chat_reads").select("user_id, last_id").eq("room_id", roomId);
    return (data ?? []) as ChatRead[];
  }

  subscribeReads(roomId: string, onRead: (r: ChatRead) => void) {
    const ch = this.sb
      .channel(`reads-${roomId}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "chat_reads", filter: `room_id=eq.${roomId}` }, (p) =>
        onRead(p.new as ChatRead),
      )
      .subscribe();
    return () => {
      void this.sb.removeChannel(ch);
    };
  }

  async deleteMessage(id: number) {
    const { error } = await this.sb.from("chat_messages").delete().eq("id", id);
    if (error) throw friendlyError(error);
  }

  async reportMessage(id: number) {
    const { error } = await this.sb.from("chat_reports").insert({ message_id: id });
    if (error && error.code !== "23505") throw friendlyError(error);
  }

  subscribeRoom(roomId: string, onMessage: (m: ChatMessage) => void) {
    const ch = this.sb
      .channel(`room-${roomId}`)
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "chat_messages", filter: `room_id=eq.${roomId}` }, (p) =>
        onMessage(p.new as ChatMessage),
      )
      .subscribe();
    return () => {
      void this.sb.removeChannel(ch);
    };
  }

  async getProfiles(ids: string[]) {
    const want = [...new Set(ids)].filter(Boolean);
    if (!want.length) return [];
    const { data, error } = await this.sb.from("profiles").select("id, name, status, bio, avatar, photo, theme, frame, cls").in("id", want);
    if (error) throw friendlyError(error);
    return (data ?? []) as Profile[];
  }

  async getMyProfile() {
    const u = await this.getUser();
    if (!u) return null;
    const [p] = await this.getProfiles([u.id]);
    if (p) return p;
    // ครั้งแรก: สร้างโปรไฟล์จากชื่อและรูปในบัญชี Google ให้คนอื่นเห็นรูปเราในแชท
    const fresh = emptyProfile(u.id, u.name, u.photo);
    await this.saveProfile(fresh).catch(() => {});
    return fresh;
  }

  async saveProfile(d: ProfileDraft) {
    // ไม่ส่ง id: ฐานข้อมูลใส่ให้จากบัญชีที่ล็อกอินเอง
    const { error } = await this.sb.from("profiles").upsert(cleanDraft(d), { onConflict: "id" });
    if (error) throw friendlyError(error);
  }

  async sendFeedback(kind: FeedbackKind, body: string, contact: string) {
    const { error } = await this.sb.from("feedback").insert({ kind, body: body.trim(), contact: contact.trim() || null });
    if (error) throw friendlyError(error);
  }

  async pushSubscribe(endpoint: string, p256dh: string, auth: string) {
    const { error } = await this.sb.rpc("push_subscribe", { p_endpoint: endpoint, p_p256dh: p256dh, p_auth: auth });
    if (error) throw friendlyError(error);
  }

  async pushUnsubscribe(endpoint: string) {
    await this.sb.rpc("push_unsubscribe", { p_endpoint: endpoint });
  }
}

/* โหมดทดลอง: เก็บในเบราว์เซอร์เครื่องนี้ ใช้ดูหน้าตาก่อนต่อ Supabase */
const DEMO_KEY = "kanarat-hub-demo-v3";
const DEMO_USER: AuthUser = { id: "demo-user", email: "demo@" + SCHOOL_DOMAIN, name: "นักเรียนทดลอง", photo: null };
type DemoDb = {
  signedIn: boolean;
  ferry: FerryReport[];
  lastReport?: number;
  rooms?: ChatRoom[];
  joined?: string[];
  messages?: ChatMessage[];
};
const DEMO_ROOMS: ChatRoom[] = [
  { id: "r-school", name: "แชทรวม", topic: null, kind: "school", invite_code: null, created_by: null },
  { id: "r-lost", name: "ของหาย", topic: null, kind: "school", invite_code: null, created_by: null },
];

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

  // ---- แชท (โหมดทดลอง: แชร์กันได้แค่แท็บในเครื่องเดียว) ----
  private bc = typeof BroadcastChannel !== "undefined" ? new BroadcastChannel("kanarat-chat-demo") : null;

  private chat(db = this.load()) {
    db.rooms ??= [...DEMO_ROOMS];
    db.joined ??= [];
    db.messages ??= [
      {
        id: 1, room_id: "r-school", user_id: "demo-bot", author_name: "ระบบ (โหมดทดลอง)",
        body: "นี่คือโหมดทดลอง ข้อความเก็บในเครื่องนี้เท่านั้น ลองเปิดอีกแท็บแล้วพิมพ์คุยกันดู", created_at: new Date().toISOString(),
      },
    ];
    return db as Required<DemoDb>;
  }

  private requireUser(db: DemoDb) {
    if (!db.signedIn) throw new Error("ล็อกอินด้วยอีเมลโรงเรียนก่อน");
  }

  async listRooms() {
    const db = this.chat();
    return db.rooms.filter((r) => r.kind !== "private" || db.joined.includes(r.id));
  }

  async createRoom(name: string, topic: string, isPrivate: boolean) {
    const db = this.chat();
    this.requireUser(db);
    const room: ChatRoom = {
      id: crypto.randomUUID(), name: name.trim(), topic: topic.trim() || null, kind: isPrivate ? "private" : "public",
      invite_code: isPrivate ? Math.random().toString(36).slice(2, 8).toUpperCase() : null, created_by: DEMO_USER.id,
    };
    db.rooms.push(room);
    db.joined.push(room.id);
    this.save(db);
    return room.id;
  }

  async joinRoom(code: string) {
    const db = this.chat();
    this.requireUser(db);
    const room = db.rooms.find((r) => r.invite_code === code.trim().toUpperCase());
    if (!room) throw new Error("ไม่พบห้องจากรหัสนี้");
    if (!db.joined.includes(room.id)) db.joined.push(room.id);
    this.save(db);
    return room.id;
  }

  async leaveRoom(roomId: string) {
    const db = this.chat();
    db.joined = db.joined.filter((j) => j !== roomId);
    this.save(db);
  }

  async listMessages(roomId: string) {
    return this.chat().messages.filter((m) => m.room_id === roomId).slice(-60);
  }

  async sendMessage(roomId: string, body: string) {
    const db = this.chat();
    this.requireUser(db);
    const mine = db.messages.filter((m) => m.user_id === DEMO_USER.id);
    if (mine.length && Date.now() - Date.parse(mine[mine.length - 1].created_at) < 2000) throw new Error("ส่งถี่เกินไป รอแป๊บนึง");
    const m: ChatMessage = {
      id: Date.now(), room_id: roomId, user_id: DEMO_USER.id, author_name: DEMO_USER.name, body: body.trim().slice(0, 500),
      created_at: new Date().toISOString(),
    };
    db.messages.push(m);
    db.messages = db.messages.slice(-500);
    this.save(db);
    this.bc?.postMessage(m);
    this.local.forEach((cb) => cb(m));
  }

  // ไฟล์ในโหมดทดลองอยู่แค่ในหน้านี้ (ไม่เก็บถาวร)
  private files = new Map<string, string>();

  async sendMedia(roomId: string, kind: "image" | "voice", file: Blob, ext: string, extra: { duration?: number; wave?: string } = {}) {
    const db = this.chat();
    this.requireUser(db);
    const path = `${roomId}/${crypto.randomUUID()}.${ext}`;
    this.files.set(path, URL.createObjectURL(file));
    const m: ChatMessage = {
      id: Date.now(), room_id: roomId, user_id: DEMO_USER.id, author_name: DEMO_USER.name, body: "",
      created_at: new Date().toISOString(), kind, media: path,
      duration: kind === "voice" ? Math.max(1, Math.round(extra.duration ?? 1)) : null, wave: extra.wave ?? null,
    };
    db.messages.push(m);
    this.save(db);
    this.local.forEach((cb) => cb(m));
  }

  async mediaUrls(paths: string[]) {
    return Object.fromEntries(paths.filter((p) => this.files.has(p)).map((p) => [p, this.files.get(p)!]));
  }

  async markRead() {}
  async listReads() {
    return [];
  }
  subscribeReads() {
    return () => {};
  }

  async deleteMessage(id: number) {
    const db = this.chat();
    db.messages = db.messages.filter((m) => !(m.id === id && m.user_id === DEMO_USER.id));
    this.save(db);
  }

  async reportMessage() {
    /* โหมดทดลองไม่มีคนอื่นมารายงานด้วย */
  }

  private local = new Set<(m: ChatMessage) => void>();

  subscribeRoom(roomId: string, onMessage: (m: ChatMessage) => void) {
    const cb = (m: ChatMessage) => m.room_id === roomId && onMessage(m);
    const onBc = (e: MessageEvent<ChatMessage>) => cb(e.data);
    this.local.add(cb);
    this.bc?.addEventListener("message", onBc);
    return () => {
      this.local.delete(cb);
      this.bc?.removeEventListener("message", onBc);
    };
  }

  // ---- โปรไฟล์ / แจ้งปัญหา (โหมดทดลอง: เก็บในเครื่อง)
  private profiles(): Record<string, Profile> {
    try {
      return JSON.parse(localStorage.getItem(DEMO_KEY + "-profiles") ?? "{}");
    } catch {
      return {};
    }
  }

  async getProfiles(ids: string[]) {
    const all = this.profiles();
    return ids.map((i) => all[i]).filter(Boolean);
  }

  async getMyProfile() {
    if (!this.load().signedIn) return null;
    return this.profiles()[DEMO_USER.id] ?? emptyProfile(DEMO_USER.id, DEMO_USER.name, null);
  }

  async saveProfile(d: ProfileDraft) {
    const all = this.profiles();
    all[DEMO_USER.id] = { id: DEMO_USER.id, ...cleanDraft(d) };
    localStorage.setItem(DEMO_KEY + "-profiles", JSON.stringify(all));
    const db = this.chat();
    const name = all[DEMO_USER.id].name;
    if (name) db.messages.forEach((m) => m.user_id === DEMO_USER.id && (m.author_name = name));
    this.save(db);
  }

  async sendFeedback(_kind: FeedbackKind, body: string) {
    if (body.trim().length < 3) throw new Error("เขียนอีกนิด");
  }

  async pushSubscribe() {}
  async pushUnsubscribe() {}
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
