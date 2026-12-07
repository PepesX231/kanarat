// ทดสอบกฎสิทธิ์ใน schema.sql บน Postgres จริง (PGlite) โดยจำลองผู้ใช้ Supabase · npm run test:db
import { PGlite } from "@electric-sql/pglite";
import { readFileSync } from "node:fs";

const schema = readFileSync(new URL("./schema.sql", import.meta.url), "utf8");
const db = new PGlite();

// จำลองสิ่งที่ Supabase มีให้
await db.exec(`
create role anon nologin; create role authenticated nologin;
create schema auth;
create table auth.users (id uuid primary key, email text, raw_user_meta_data jsonb);
create function auth.uid() returns uuid language sql stable as $$
  select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
create function auth.jwt() returns jsonb language sql stable as $$
  select coalesce(nullif(current_setting('request.jwt.claims', true), ''), '{}')::jsonb $$;
grant usage on schema auth to anon, authenticated;
grant usage on schema public to anon, authenticated;
alter default privileges in schema public grant all on tables to anon, authenticated;
alter default privileges in schema public grant all on sequences to anon, authenticated;
alter default privileges in schema public grant all on functions to anon, authenticated;
create publication supabase_realtime;
`);

await db.exec(schema);
await db.exec(schema); // รันซ้ำต้องได้
console.log("schema x2 OK");

const U = {
  a: ["11111111-1111-1111-1111-111111111111", "a@kanarat.ac.th", "สมชาย ใจดี"],
  b: ["22222222-2222-2222-2222-222222222222", "b@kanarat.ac.th", "สมหญิง"],
  c: ["33333333-3333-3333-3333-333333333333", "c@kanarat.ac.th", "ซี"],
  d: ["44444444-4444-4444-4444-444444444444", "d@kanarat.ac.th", "ดี"],
  x: ["55555555-5555-5555-5555-555555555555", "x@gmail.com", "คนนอก"],
};
for (const [id, email, name] of Object.values(U))
  await db.query("insert into auth.users values ($1,$2,$3)", [id, email, { full_name: name }]);

async function as(u, sql, params = []) {
  return db.transaction(async (tx) => {
    if (u) {
      const [id, email] = U[u];
      await tx.query("select set_config('request.jwt.claim.sub',$1,true), set_config('request.jwt.claims',$2,true)",
        [id, JSON.stringify({ sub: id, email })]);
      await tx.exec("set local role authenticated");
    } else await tx.exec("set local role anon");
    return (await tx.query(sql, params)).rows;
  });
}
let pass = 0, fail = 0;
async function ok(name, fn) {
  try { const r = await fn(); if (r === false) throw new Error("false"); pass++; console.log("PASS", name); }
  catch (e) { fail++; console.log("FAIL", name, "→", e.message); }
}
async function denied(name, fn) {
  try { await fn(); fail++; console.log("FAIL", name, "→ ควรโดนปฏิเสธแต่ผ่าน"); }
  catch (e) { pass++; console.log("PASS", name, "(" + e.message.slice(0, 60) + ")"); }
}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// ---- ห้อง
const rooms = await as("a", "select id, name, kind from chat_rooms order by name");
await ok("เห็นห้องโรงเรียน 2 ห้อง", () => rooms.length === 2);
const main = rooms.find((r) => r.name === "แชทรวม").id;
await ok("คนนอกโรงเรียนไม่เห็นห้อง", async () => (await as("x", "select id from chat_rooms")).length === 0);
await ok("anon ไม่เห็นห้อง", async () => { try { return (await as(null, "select id from chat_rooms")).length === 0; } catch { return true; } });

// ---- ข้อความ
await ok("a ส่งข้อความ", () => as("a", "insert into chat_messages (room_id, body) values ($1,'สวัสดี')", [main]));
await denied("a ส่งถี่เกิน (ภายใน 2 วิ)", () => as("a", "insert into chat_messages (room_id, body) values ($1,'ซ้ำ')", [main]));
await ok("ชื่อผู้ส่งมาจากบัญชี ปลอมไม่ได้", async () => {
  const r = await as("b", "select author_name, user_id from chat_messages");
  return r.length === 1 && r[0].author_name === "สมชาย ใจดี" && r[0].user_id === U.a[0];
});
await denied("ส่งชื่อปลอมเองไม่ได้", () => as("b", "insert into chat_messages (room_id, body, author_name) values ($1,'x','ครูใหญ่')", [main]));
await denied("แอบใส่ user_id คนอื่นไม่ได้", () => as("b", "insert into chat_messages (room_id, body, user_id) values ($1,'x',$2)", [main, U.a[0]]));
await denied("คนนอกส่งไม่ได้", () => as("x", "insert into chat_messages (room_id, body) values ($1,'hi')", [main]));
await denied("ข้อความว่างไม่ได้", () => as("b", "insert into chat_messages (room_id, body) values ($1,'   ')", [main]));
await denied("แก้ข้อความคนอื่น (update) ไม่ได้", () => as("b", "update chat_messages set body='แก้'"));

// ---- ห้องส่วนตัว
const [priv] = await as("a", "select * from create_room('ติวฟิสิกส์ ม.5', '', true)");
await ok("สร้างห้องส่วนตัวได้รหัสเชิญ 6 ตัว", () => /^[0-9A-F]{6}$/.test(priv.invite_code));
await ok("เจ้าของเห็นห้องส่วนตัว", async () => (await as("a", "select id from chat_rooms where id=$1", [priv.id])).length === 1);
await ok("คนอื่นไม่เห็นห้องส่วนตัว", async () => (await as("b", "select id from chat_rooms where id=$1", [priv.id])).length === 0);
await sleep(2100);
await ok("เจ้าของส่งในห้องส่วนตัว", () => as("a", "insert into chat_messages (room_id, body) values ($1,'ลับ')", [priv.id]));
await ok("คนอื่นอ่านข้อความห้องส่วนตัวไม่ได้", async () => (await as("b", "select id from chat_messages where room_id=$1", [priv.id])).length === 0);
await denied("คนอื่นส่งเข้าห้องส่วนตัวไม่ได้", () => as("b", "insert into chat_messages (room_id, body) values ($1,'บุก')", [priv.id]));
await denied("รหัสผิดเข้าไม่ได้", () => as("b", "select join_room('ZZZZZZ')"));
await ok("รหัสถูก (ตัวเล็ก/เว้นวรรค) เข้าได้", async () => (await as("b", "select join_room($1) as r", [" " + priv.invite_code.toLowerCase() + " "]))[0].r === priv.id);
await ok("เข้าแล้วอ่านได้", async () => (await as("b", "select id from chat_messages where room_id=$1", [priv.id])).length === 1);
await denied("คนนอกโรงเรียนใช้รหัสไม่ได้", () => as("x", "select join_room($1)", [priv.invite_code]));
await ok("ออกจากห้องได้", async () => { await as("b", "delete from chat_members where room_id=$1", [priv.id]); return (await as("b", "select id from chat_rooms where id=$1", [priv.id])).length === 0; });
await denied("แอบเพิ่มตัวเองเป็นสมาชิกตรง ๆ ไม่ได้", () => as("b", "insert into chat_members (room_id) values ($1)", [priv.id]));
await ok("ลบสมาชิกคนอื่นไม่ได้ (0 แถว)", async () => { await as("b", "delete from chat_members where room_id=$1", [priv.id]); return (await as("a", "select id from chat_rooms where id=$1", [priv.id])).length === 1; });

// ---- ห้องเปิด + จำกัดวันละ 3
const [pub] = await as("b", "select * from create_room('ชมรมดนตรี', 'เล่นกีตาร์', false)");
await ok("ห้องเปิดไม่มีรหัสเชิญ", () => pub.invite_code === null);
await ok("คนอื่นเห็นห้องเปิด", async () => (await as("c", "select id from chat_rooms where id=$1", [pub.id])).length === 1);
await as("b", "select * from create_room('ห้องสอง', '', false)");
await as("b", "select * from create_room('ห้องสาม', '', false)");
await denied("สร้างห้องที่ 4 ในวันเดียวไม่ได้", () => as("b", "select * from create_room('ห้องสี่', '', false)"));
await denied("insert ห้องตรง ๆ ไม่ได้", () => as("c", "insert into chat_rooms (name, kind) values ('แอบ', 'school')"));
await denied("ชื่อห้องสั้นเกินไม่ได้", () => as("c", "select * from create_room('a', '', false)"));
await ok("ลบห้องโรงเรียนไม่ได้ (0 แถว)", async () => { await as("a", "delete from chat_rooms where id=$1", [main]); return (await as("a", "select id from chat_rooms where id=$1", [main])).length === 1; });
await ok("คนอื่นลบห้องเราไม่ได้", async () => { await as("c", "delete from chat_rooms where id=$1", [pub.id]); return (await as("c", "select id from chat_rooms where id=$1", [pub.id])).length === 1; });
await ok("เจ้าของลบห้องตัวเองได้", async () => { await as("b", "delete from chat_rooms where id=$1", [pub.id]); return (await as("c", "select id from chat_rooms where id=$1", [pub.id])).length === 0; });

// ---- ลบ / รายงาน
const [msg] = await as("c", "select id from chat_messages where room_id=$1 and body='สวัสดี'", [main]);
await ok("คนอื่นลบข้อความ a ไม่ได้", async () => { await as("c", "delete from chat_messages where id=$1", [msg.id]); return (await as("c", "select id from chat_messages where id=$1", [msg.id])).length === 1; });
await ok("รายงานคนที่ 1", () => as("b", "insert into chat_reports (message_id) values ($1)", [msg.id]));
await denied("รายงานซ้ำคนเดิมไม่ได้", () => as("b", "insert into chat_reports (message_id) values ($1)", [msg.id]));
await ok("รายงานคนที่ 2 ยังไม่ซ่อน", async () => { await as("c", "insert into chat_reports (message_id) values ($1)", [msg.id]); return (await as("c", "select id from chat_messages where id=$1", [msg.id])).length === 1; });
await denied("คนนอกโรงเรียนรายงานไม่ได้", () => as("x", "insert into chat_reports (message_id) values ($1)", [msg.id]));
await ok("รายงานคนที่ 3 → ซ่อน", async () => { await as("d", "insert into chat_reports (message_id) values ($1)", [msg.id]); return (await as("c", "select id from chat_messages where id=$1", [msg.id])).length === 0; });
await ok("ใครอ่านรายงานไม่ได้ (ไม่รู้ใครแจ้ง)", async () => { try { return (await as("a", "select * from chat_reports")).length === 0; } catch { return true; } });
await sleep(2100);
await ok("ลบข้อความตัวเองได้", async () => {
  await as("c", "insert into chat_messages (room_id, body) values ($1,'จะลบ')", [main]);
  await as("c", "delete from chat_messages where body='จะลบ'");
  return (await as("c", "select id from chat_messages where body='จะลบ'")).length === 0;
});

// ---- 20 ข้อความ/นาที (ข้ามเงื่อนไข 2 วิ ด้วยการเลื่อนเวลาข้อความเก่า)
await db.exec(`begin; select set_config('request.jwt.claim.sub', '${U.d[0]}', true);
  insert into chat_messages (room_id, body, created_at)
  select '${main}', 'm'||g, now() - interval '10 seconds' from generate_series(1,20) g; commit;`);
await denied("ข้อความที่ 21 ในนาทีเดียวไม่ได้", () => as("d", "insert into chat_messages (room_id, body) values ($1,'21')", [main]));

// ---- เรือ
await ok("anon ดูสถานะเรือได้", () => as(null, "select status from ferry_reports"));
await ok("นักเรียนแจ้งเรือได้", () => as("a", "insert into ferry_reports (status) values ('queue')"));
await denied("แจ้งเรือซ้ำใน 5 นาทีไม่ได้", () => as("a", "insert into ferry_reports (status) values ('normal')"));
await denied("คนนอกแจ้งเรือไม่ได้", () => as("x", "insert into ferry_reports (status) values ('normal')"));
await denied("ดูว่าใครแจ้งเรือไม่ได้", () => as("b", "select created_by from ferry_reports"));

// ---- โปรไฟล์
await ok("a สร้างโปรไฟล์", () => as("a", "insert into profiles (name, status, theme, frame, avatar) values ('ชายเท่','เหนื่อย','night','glow','trophy')"));
await ok("b เห็นโปรไฟล์ a", async () => (await as("b", "select name from profiles where id=$1", [U.a[0]]))[0]?.name === "ชายเท่");
await ok("คนนอกโรงเรียนไม่เห็นโปรไฟล์", async () => (await as("x", "select id from profiles")).length === 0);
await denied("anon อ่านโปรไฟล์ไม่ได้", () => as(null, "select id from profiles"));
await ok("b แก้โปรไฟล์ a ไม่ได้ (0 แถว)", async () => { await as("b", "update profiles set name='โดนแฮก' where id=$1", [U.a[0]]); return (await as("a", "select name from profiles"))[0].name === "ชายเท่"; });
await denied("สร้างโปรไฟล์ในชื่อคนอื่น (ใส่ id) ไม่ได้", () => as("b", "insert into profiles (id, name) values ($1,'ปลอม')", [U.c[0]]));
await denied("ธีมแปลก ๆ (CSS) ไม่ได้", () => as("c", "insert into profiles (theme) values ('red;}')"));
await denied("รูปจากเว็บอื่นไม่ได้", () => as("c", "insert into profiles (photo) values ('https://evil.example/x.png')"));
await denied("คนนอกโรงเรียนสร้างโปรไฟล์ไม่ได้", () => as("x", "insert into profiles (name) values ('x')"));
await ok("a แก้โปรไฟล์ตัวเองได้", async () => { await as("a", "update profiles set bio='สวัสดี' where id=$1", [U.a[0]]); return (await as("a", "select bio from profiles"))[0].bio === "สวัสดี"; });
await sleep(2100);
await ok("ข้อความใช้ชื่อเล่นจากโปรไฟล์", async () => { await as("a", "insert into chat_messages (room_id, body) values ($1,'ชื่อใหม่')", [main]); return (await as("b", "select author_name from chat_messages where body='ชื่อใหม่'"))[0].author_name === "ชายเท่"; });

// ---- แจ้งปัญหา
await ok("anon แจ้งปัญหาได้", () => as(null, "insert into feedback (kind, body) values ('bug','กดแล้วค้าง')"));
await denied("anon อ่านแจ้งปัญหาไม่ได้", () => as(null, "select * from feedback"));
await denied("นักเรียนอ่านแจ้งปัญหาไม่ได้", () => as("a", "select * from feedback"));
await denied("ข้อความสั้นเกินไม่ได้", () => as(null, "insert into feedback (kind, body) values ('bug','x')"));

// ---- แจ้งเตือน
const ep = 'https://fcm.googleapis.com/fcm/send/abc';
await ok('b เปิดแจ้งเตือนได้', () => as('b', 'select push_subscribe($1,$2,$3)', [ep, 'k', 'x']));
await denied('anon เปิดแจ้งเตือนไม่ได้', () => as(null, 'select push_subscribe($1,$2,$3)', ['https://e/1', 'k', 'x']));
await denied('คนนอกโรงเรียนเปิดแจ้งเตือนไม่ได้', () => as('x', 'select push_subscribe($1,$2,$3)', ['https://e/2', 'k', 'x']));
await denied('นักเรียนอ่านรายชื่อเครื่องไม่ได้', () => as('a', 'select * from push_subscriptions'));
const made = (await as('a', 'select (create_room($1,null,true)).*', ['ห้องลับ']))[0];
const [pRoom, code] = Object.values(made);
await as('b', 'select join_room($1)', [code]);
await sleep(2100);
await ok('a ส่งในห้องลับ (trigger ไม่พัง)', () => as('a', "insert into chat_messages (room_id, body) values ($1,'มาเร็ว')", [pRoom]));
const mid = (await db.query("select id from chat_messages where body='มาเร็ว'")).rows[0].id;
const secret = (await db.query('select secret from private.push_config')).rows[0].secret;
await ok('รหัสลับสุ่มยาว 64 ตัว', () => secret.length === 64);
await denied('anon อ่านรหัสลับไม่ได้', () => as(null, 'select secret from private.push_config'));
await denied('push_targets รหัสผิดไม่ได้', () => as(null, 'select * from push_targets($1,$2)', [mid, 'wrong']));
await ok('push_targets รหัสถูก ได้เครื่องของ b เท่านั้น', async () => { const r = await as(null, 'select * from push_targets($1,$2)', [mid, secret]); return r.length === 1 && r[0].endpoint === ep && r[0].room_name === 'ห้องลับ'; });
await ok('ห้องโรงเรียนไม่เด้ง', async () => { const m = (await db.query("select id from chat_messages where body='ชื่อใหม่'")).rows[0].id; return (await as(null, 'select * from push_targets($1,$2)', [m, secret])).length === 0; });
await ok('ทิ้งเครื่องที่หมดอายุได้', async () => { await as(null, 'select push_drop($1,$2)', [ep, secret]); return (await db.query('select 1 from push_subscriptions')).rows.length === 0; });

// ---- รูป / เสียง / อ่านแล้ว
const fid = '0e4f5c1a-1111-4a1a-9a1a-123456789abc';
await sleep(2100);
await ok('b ส่งรูปในห้องลับ', () => as('b', "insert into chat_messages (room_id, body, kind, media) values ($1, '', 'image', $2)", [pRoom, pRoom + '/' + fid + '.jpg']));
await sleep(2100);
await denied('ส่งรูปที่ไฟล์อยู่ห้องอื่นไม่ได้', () => as('b', "insert into chat_messages (room_id, body, kind, media) values ($1, '', 'image', $2)", [pRoom, main + '/' + fid + '.jpg']));
await sleep(2100);
await denied('ลิงก์รูปแปลก ๆ ไม่ได้', () => as('b', "insert into chat_messages (room_id, body, kind, media) values ($1, '', 'image', 'https://evil/x.jpg')", [pRoom]));
await sleep(2100);
await ok('b ส่งเสียง 5 วิ', () => as('b', "insert into chat_messages (room_id, body, kind, media, duration, wave) values ($1, '', 'voice', $2, 5, 'a3z09')", [pRoom, pRoom + '/' + fid + '.webm']));
await sleep(2100);
await denied('เสียงยาวเกิน 60 วิไม่ได้', () => as('b', "insert into chat_messages (room_id, body, kind, media, duration) values ($1, '', 'voice', $2, 90)", [pRoom, pRoom + '/' + fid + '.webm']));
await denied('ข้อความว่างไม่ได้', () => as('c', "insert into chat_messages (room_id, body) values ($1, '  ')", [main]));
await ok('เห็นไฟล์ห้องลับได้ (สมาชิก)', async () => (await as('a', 'select can_see_media($1) as v', [pRoom + '/' + fid + '.jpg']))[0].v === true);
await ok('คนนอกห้องลับไม่เห็นไฟล์', async () => (await as('c', 'select can_see_media($1) as v', [pRoom + '/' + fid + '.jpg']))[0].v === false);
await ok('ชื่อไฟล์แปลกไม่เห็น', async () => (await as('a', 'select can_see_media($1) as v', ['../etc/passwd']))[0].v === false);
const lastId = (await db.query('select max(id) as m from chat_messages where room_id=$1', [pRoom])).rows[0].m;
await ok('a อ่านแล้ว', () => as('a', 'select mark_read($1, $2)', [pRoom, lastId]));
await ok('อ่านเกินข้อความล่าสุดไม่ได้ (ตัดให้)', async () => { await as('a', 'select mark_read($1, $2)', [pRoom, 999999]); return Number((await as('b', 'select last_id from chat_reads where room_id=$1', [pRoom]))[0].last_id) === Number(lastId); });
await denied('c อ่านห้องที่ไม่ได้อยู่ไม่ได้', () => as('c', 'select mark_read($1, 1)', [pRoom]));
await ok('c ไม่เห็นว่าใครอ่านห้องลับ', async () => (await as('c', 'select * from chat_reads where room_id=$1', [pRoom])).length === 0);
await denied('เขียน chat_reads ตรง ๆ ไม่ได้', () => as('c', 'insert into chat_reads (room_id, user_id, last_id) values ($1, $2, 1)', [main, U.c[0]]));
await ok('แจ้งเตือนรูปขึ้นว่า ส่งรูป', async () => { await as('a', 'select push_subscribe($1,$2,$3)', ['https://fcm.googleapis.com/fcm/send/a', 'k', 'x']); const m = (await db.query("select id from chat_messages where kind='image'")).rows[0].id; const r = await as(null, 'select body from push_targets($1,$2)', [m, secret]); return r.length === 1 && r[0].body === 'ส่งรูป'; });

// ---- ย้ายจากฐานเก่า (4 ห้อง) ต้องเหลือ 2
await db.exec("insert into chat_rooms (name, kind) values ('เรือ / การเดินทาง', 'school')");
await db.exec(schema);
await ok("รันซ้ำแล้วห้องเก่าหาย เหลือ 2 ห้อง", async () => (await db.query("select name from chat_rooms where kind='school'")).rows.length === 2);

await ok("chat_messages อยู่ใน realtime", async () => (await db.query("select 1 from pg_publication_tables where pubname='supabase_realtime' and tablename='chat_messages'")).rows.length === 1);

console.log(`\n${pass} ผ่าน, ${fail} ไม่ผ่าน`);
process.exit(fail ? 1 : 0);
