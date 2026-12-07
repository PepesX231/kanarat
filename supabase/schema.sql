-- Kanarat Hub: ฐานข้อมูล + กฎสิทธิ์ (Row Level Security)
-- ใช้เก็บแค่ "รายงานสถานะเรือข้ามฟาก" (ตารางเรียนและค่าฝุ่นดึงอัตโนมัติ ไม่ต้องเก็บที่นี่)
-- วิธีใช้: Supabase Dashboard > SQL Editor > วางทั้งไฟล์ > Run (รันซ้ำได้)

create or replace function public.is_school_user()
returns boolean
language sql stable
as $$
  select coalesce(lower(auth.jwt() ->> 'email') like '%@kanarat.ac.th', false)
$$;

create table if not exists public.ferry_reports (
  id          uuid primary key default gen_random_uuid(),
  status      text not null check (status in ('normal', 'queue', 'stopped', 'flood')),
  note        text check (char_length(note) <= 120),
  created_by  uuid not null default auth.uid() references auth.users (id) on delete cascade,
  created_at  timestamptz not null default now()
);
create index if not exists ferry_recent on public.ferry_reports (created_at desc);
create index if not exists ferry_by_user on public.ferry_reports (created_by, created_at desc);

-- กันสแปม: นับจากฐานข้อมูล ไม่เชื่อฝั่งเบราว์เซอร์
create or replace function public.my_recent_ferry_reports(window_interval interval)
returns integer
language sql stable security definer set search_path = public
as $$
  select count(*)::int from public.ferry_reports
  where created_by = auth.uid() and created_at > now() - window_interval
$$;

alter table public.ferry_reports enable row level security;

-- ทุกคนเปิดดูสถานะได้ (ไม่ต้องล็อกอิน) แต่ไม่เห็นว่าใครแจ้ง
drop policy if exists ferry_select on public.ferry_reports;
create policy ferry_select on public.ferry_reports for select to anon, authenticated
  using (created_at > now() - interval '1 day');

-- แจ้งได้เฉพาะอีเมลโรงเรียน 1 ครั้งต่อ 5 นาที
drop policy if exists ferry_insert on public.ferry_reports;
create policy ferry_insert on public.ferry_reports for insert to authenticated
  with check (public.is_school_user()
              and created_by = auth.uid()
              and public.my_recent_ferry_reports(interval '5 minutes') = 0);

revoke all on public.ferry_reports from anon, authenticated;
grant select (id, status, note, created_at) on public.ferry_reports to anon, authenticated;
grant insert (status, note) on public.ferry_reports to authenticated;

-- =====================================================================
-- แชท: ห้องรวมทั้งโรงเรียน + ห้องที่นักเรียนสร้างเอง (แบบ Discord)
-- เข้าได้เฉพาะอีเมล @kanarat.ac.th · ชื่อที่โชว์ดึงจากบัญชี Google (ปลอมชื่อคนอื่นไม่ได้)
-- ข้อความที่โดนรายงาน 3 คนขึ้นไปจะถูกซ่อนเอง ไม่ต้องมีแอดมินคอยเฝ้า
-- =====================================================================

create table if not exists public.chat_rooms (
  id          uuid primary key default gen_random_uuid(),
  name        text not null check (char_length(btrim(name)) between 2 and 40),
  topic       text check (char_length(topic) <= 80),
  kind        text not null check (kind in ('school', 'public', 'private')),
  invite_code text unique,
  created_by  uuid default auth.uid() references auth.users (id) on delete set null,
  created_at  timestamptz not null default now()
);

create table if not exists public.chat_members (
  room_id   uuid not null references public.chat_rooms (id) on delete cascade,
  user_id   uuid not null default auth.uid() references auth.users (id) on delete cascade,
  joined_at timestamptz not null default now(),
  primary key (room_id, user_id)
);

create table if not exists public.chat_messages (
  id          bigint generated always as identity primary key,
  room_id     uuid not null references public.chat_rooms (id) on delete cascade,
  user_id     uuid not null default auth.uid() references auth.users (id) on delete cascade,
  author_name text not null default '',
  body        text not null check (char_length(btrim(body)) between 1 and 500),
  hidden      boolean not null default false,
  created_at  timestamptz not null default now()
);
create index if not exists chat_messages_room on public.chat_messages (room_id, id desc);
create index if not exists chat_messages_user on public.chat_messages (user_id, created_at desc);

create table if not exists public.chat_reports (
  message_id bigint not null references public.chat_messages (id) on delete cascade,
  user_id    uuid not null default auth.uid() references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (message_id, user_id)
);

-- ห้องของโรงเรียนมีแค่ 2 ห้อง: แชทรวม กับ ของหาย
-- (ฐานเก่ามี 4 ห้อง: เปลี่ยนชื่อ 2 ห้องแรก แล้วลบ 2 ห้องที่เลิกใช้)
update public.chat_rooms set name = 'แชทรวม', topic = null where kind = 'school' and name = 'ห้องรวมทั้งโรงเรียน';
update public.chat_rooms set name = 'ของหาย', topic = null where kind = 'school' and name = 'ของหาย-เจอของ';
delete from public.chat_rooms where kind = 'school' and name in ('ถามการบ้าน / ติวกัน', 'เรือ / การเดินทาง');
insert into public.chat_rooms (name, topic, kind)
select * from (values
  ('แชทรวม', null::text, 'school'),
  ('ของหาย', null::text, 'school')
) as v(name, topic, kind)
where not exists (select 1 from public.chat_rooms where kind = 'school');

-- ตัวช่วย (security definer = อ่านข้ามสิทธิ์เพื่อเช็กเท่านั้น)
create or replace function public.can_see_room(r uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select public.is_school_user() and exists (
    select 1 from public.chat_rooms c
    where c.id = r and (c.kind in ('school', 'public')
      or exists (select 1 from public.chat_members m where m.room_id = r and m.user_id = auth.uid())))
$$;

create or replace function public.my_recent_messages(window_interval interval)
returns integer language sql stable security definer set search_path = public as $$
  select count(*)::int from public.chat_messages
  where user_id = auth.uid() and created_at > now() - window_interval
$$;

create or replace function public.my_recent_rooms(window_interval interval)
returns integer language sql stable security definer set search_path = public as $$
  select count(*)::int from public.chat_rooms
  where created_by = auth.uid() and created_at > now() - window_interval
$$;

-- ใส่ชื่อจริงจากบัญชี Google ให้เอง (ผู้ใช้ส่งชื่อมาเองไม่ได้)
create or replace function public.chat_set_author()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  new.author_name := coalesce(
    (select nullif(btrim(name), '') from public.profiles where id = auth.uid()),
    (select coalesce(raw_user_meta_data ->> 'full_name', raw_user_meta_data ->> 'name', split_part(email, '@', 1))
     from auth.users where id = auth.uid()), 'นักเรียน');
  new.user_id := auth.uid();
  new.hidden := false;
  return new;
end $$;
drop trigger if exists chat_set_author on public.chat_messages;
create trigger chat_set_author before insert on public.chat_messages
  for each row execute function public.chat_set_author();

-- ห้องส่วนตัวได้รหัสเชิญอัตโนมัติ คนสร้างเป็นสมาชิกทันที
create or replace function public.chat_room_created()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.kind = 'private' then
    new.invite_code := upper(substr(md5(gen_random_uuid()::text), 1, 6));
  else
    new.invite_code := null;
  end if;
  new.created_by := auth.uid();
  return new;
end $$;
drop trigger if exists chat_room_created on public.chat_rooms;
create trigger chat_room_created before insert on public.chat_rooms
  for each row execute function public.chat_room_created();

create or replace function public.chat_room_add_owner()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.created_by is not null then
    insert into public.chat_members (room_id, user_id) values (new.id, new.created_by) on conflict do nothing;
  end if;
  return null;
end $$;
drop trigger if exists chat_room_add_owner on public.chat_rooms;
create trigger chat_room_add_owner after insert on public.chat_rooms
  for each row execute function public.chat_room_add_owner();

-- เข้าห้องส่วนตัวด้วยรหัสเชิญ
create or replace function public.join_room(code text)
returns uuid language plpgsql security definer set search_path = public as $$
declare rid uuid;
begin
  if not public.is_school_user() then raise exception 'ต้องใช้อีเมลโรงเรียน'; end if;
  select id into rid from public.chat_rooms where invite_code = upper(btrim(code));
  if rid is null then raise exception 'ไม่พบห้องจากรหัสนี้'; end if;
  insert into public.chat_members (room_id, user_id) values (rid, auth.uid()) on conflict do nothing;
  return rid;
end $$;

-- รายงานครบ 3 คน ซ่อนข้อความเอง
create or replace function public.chat_report_added()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  update public.chat_messages set hidden = true
  where id = new.message_id and (select count(*) from public.chat_reports where message_id = new.message_id) >= 3;
  return null;
end $$;
drop trigger if exists chat_report_added on public.chat_reports;
create trigger chat_report_added after insert on public.chat_reports
  for each row execute function public.chat_report_added();

alter table public.chat_rooms enable row level security;
alter table public.chat_members enable row level security;
alter table public.chat_messages enable row level security;
alter table public.chat_reports enable row level security;

drop policy if exists rooms_select on public.chat_rooms;
create policy rooms_select on public.chat_rooms for select to authenticated using (public.can_see_room(id));
-- สร้างห้องผ่านฟังก์ชันนี้เท่านั้น (วันละไม่เกิน 3 ห้องต่อคน)
drop policy if exists rooms_insert on public.chat_rooms;
create or replace function public.create_room(room_name text, room_topic text, is_private boolean)
returns table (id uuid, invite_code text) language plpgsql security definer set search_path = public as $$
declare r public.chat_rooms;
begin
  if not public.is_school_user() then raise exception 'ต้องใช้อีเมลโรงเรียน'; end if;
  if public.my_recent_rooms(interval '1 day') >= 3 then raise exception 'สร้างห้องได้วันละ 3 ห้อง'; end if;
  insert into public.chat_rooms (name, topic, kind)
  values (btrim(room_name), nullif(btrim(room_topic), ''), case when is_private then 'private' else 'public' end)
  returning * into r;
  return query select r.id, r.invite_code;
end $$;
drop policy if exists rooms_delete on public.chat_rooms;
create policy rooms_delete on public.chat_rooms for delete to authenticated
  using (created_by = auth.uid() and kind <> 'school');

drop policy if exists members_select on public.chat_members;
create policy members_select on public.chat_members for select to authenticated using (user_id = auth.uid());
drop policy if exists members_delete on public.chat_members;
create policy members_delete on public.chat_members for delete to authenticated using (user_id = auth.uid());

drop policy if exists messages_select on public.chat_messages;
create policy messages_select on public.chat_messages for select to authenticated
  using (not hidden and public.can_see_room(room_id));
-- ส่งได้ 1 ข้อความต่อ 2 วินาที และไม่เกิน 20 ข้อความต่อนาที
drop policy if exists messages_insert on public.chat_messages;
create policy messages_insert on public.chat_messages for insert to authenticated
  with check (public.can_see_room(room_id)
              and public.my_recent_messages(interval '2 seconds') = 0
              and public.my_recent_messages(interval '1 minute') < 20);
drop policy if exists messages_delete on public.chat_messages;
create policy messages_delete on public.chat_messages for delete to authenticated using (user_id = auth.uid());

drop policy if exists reports_insert on public.chat_reports;
create policy reports_insert on public.chat_reports for insert to authenticated
  with check (public.is_school_user() and user_id = auth.uid()
              and exists (select 1 from public.chat_messages m where m.id = message_id and public.can_see_room(m.room_id)));

revoke all on public.chat_rooms, public.chat_members, public.chat_messages, public.chat_reports from anon, authenticated;
grant select (id, name, topic, kind, invite_code, created_by, created_at) on public.chat_rooms to authenticated;
grant delete on public.chat_rooms to authenticated;
grant select, delete on public.chat_members to authenticated;
-- realtime ต้องอ่านได้ทุกคอลัมน์ (ข้อความที่ถูกซ่อน RLS กรองออกให้แล้ว)
grant select on public.chat_messages to authenticated;
grant insert (room_id, body) on public.chat_messages to authenticated;
grant delete on public.chat_messages to authenticated;
grant insert (message_id) on public.chat_reports to authenticated;
grant execute on function public.join_room(text) to authenticated;
grant execute on function public.create_room(text, text, boolean) to authenticated;
revoke execute on function public.create_room(text, text, boolean), public.join_room(text) from anon;

-- ส่งข้อความใหม่แบบเรียลไทม์ (ยังเคารพกฎ RLS ข้างบน)
do $$ begin
  alter publication supabase_realtime add table public.chat_messages;
exception when duplicate_object then null; end $$;
-- =====================================================================
-- โปรไฟล์ (แบบ Discord): ชื่อเล่น, สถานะ, แนะนำตัว, รูป, ธีม, กรอบ
-- ค่าตกแต่งเป็น "ชื่อชุดสำเร็จรูป" เท่านั้น เว็บแปลงเป็นสีเอง (ใส่ CSS/ลิงก์แปลก ๆ ไม่ได้)
-- เห็นโปรไฟล์กันได้เฉพาะอีเมลโรงเรียน แก้ได้แค่ของตัวเอง
-- =====================================================================
create table if not exists public.profiles (
  id         uuid primary key default auth.uid() references auth.users (id) on delete cascade,
  name       text check (char_length(btrim(name)) between 1 and 24),
  status     text check (char_length(status) <= 40),
  bio        text check (char_length(bio) <= 160),
  avatar     text not null default 'photo' check (avatar ~ '^[a-z]{2,12}$'),
  photo      text check (photo is null or photo ~ '^https://lh[0-9]\.googleusercontent\.com/[A-Za-z0-9_\-/=.]+$'),
  theme      text not null default 'lime' check (theme ~ '^[a-z]{2,12}$'),
  frame      text not null default 'ring' check (frame ~ '^[a-z]{2,12}$'),
  cls        text check (cls is null or cls ~ '^[1-6]/[0-9]{1,2}$'),
  updated_at timestamptz not null default now()
);

create or replace function public.profile_stamp()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  new.id := auth.uid();
  new.updated_at := now();
  return new;
end $$;
drop trigger if exists profile_stamp on public.profiles;
create trigger profile_stamp before insert or update on public.profiles
  for each row execute function public.profile_stamp();

alter table public.profiles enable row level security;
drop policy if exists profiles_select on public.profiles;
create policy profiles_select on public.profiles for select to authenticated using (public.is_school_user());
drop policy if exists profiles_insert on public.profiles;
create policy profiles_insert on public.profiles for insert to authenticated
  with check (public.is_school_user() and id = auth.uid());
drop policy if exists profiles_update on public.profiles;
create policy profiles_update on public.profiles for update to authenticated
  using (id = auth.uid()) with check (id = auth.uid());

revoke all on public.profiles from anon, authenticated;
grant select on public.profiles to authenticated;
grant insert (name, status, bio, avatar, photo, theme, frame, cls) on public.profiles to authenticated;
grant update (name, status, bio, avatar, photo, theme, frame, cls) on public.profiles to authenticated;

-- =====================================================================
-- แจ้งปัญหา / ไอเดีย ถึงคนทำเว็บ (ไม่ต้องล็อกอินก็ส่งได้ · อ่านได้ใน Dashboard เท่านั้น)
-- =====================================================================
create table if not exists public.feedback (
  id         bigint generated always as identity primary key,
  kind       text not null check (kind in ('bug', 'idea', 'other')),
  body       text not null check (char_length(btrim(body)) between 3 and 500),
  contact    text check (char_length(contact) <= 80),
  user_id    uuid default auth.uid() references auth.users (id) on delete set null,
  created_at timestamptz not null default now()
);

-- กันสแปม: ทั้งเว็บรับได้ไม่เกิน 20 ข้อความต่อนาที
create or replace function public.feedback_recent()
returns integer language sql stable security definer set search_path = public as $$
  select count(*)::int from public.feedback where created_at > now() - interval '1 minute'
$$;

alter table public.feedback enable row level security;
drop policy if exists feedback_insert on public.feedback;
create policy feedback_insert on public.feedback for insert to anon, authenticated
  with check (public.feedback_recent() < 20 and (user_id is null or user_id = auth.uid()));

revoke all on public.feedback from anon, authenticated;
grant insert (kind, body, contact) on public.feedback to anon, authenticated;

-- =====================================================================
-- แจ้งเตือนเด้งบนมือถือ (Web Push)
-- มีข้อความใหม่ → trigger เรียก /api/push ของเว็บ (ผ่าน pg_net) พร้อมรหัสลับ
-- → เว็บขอรายชื่อเครื่องที่ต้องเด้งด้วย push_targets() แล้วส่งผ่าน Google/Apple
-- เด้งเฉพาะห้องที่เป็นสมาชิก (ห้องที่สร้าง/เข้าด้วยรหัส) ห้องของโรงเรียนไม่เด้ง กันรก
-- =====================================================================
do $$ begin create extension if not exists pg_net; exception when others then null; end $$;

create schema if not exists private;
revoke all on schema private from public;
create table if not exists private.push_config (
  id     int primary key check (id = 1),
  url    text not null,
  secret text not null
);
alter table private.push_config enable row level security;
-- รหัสลับสุ่มในฐานข้อมูลเอง (ไม่มีใครพิมพ์) แล้วเจ้าของเว็บคัดลอกไปใส่ Netlify ชื่อ PUSH_SECRET
insert into private.push_config (id, url, secret)
values (1, 'https://kanarat.netlify.app/api/push',
        replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', ''))
on conflict (id) do nothing;

create table if not exists public.push_subscriptions (
  endpoint   text primary key check (endpoint ~ '^https://' and char_length(endpoint) <= 1000),
  user_id    uuid not null references auth.users (id) on delete cascade,
  p256dh     text not null check (char_length(p256dh) <= 200),
  auth       text not null check (char_length(auth) <= 100),
  created_at timestamptz not null default now()
);
create index if not exists push_subscriptions_user on public.push_subscriptions (user_id);
alter table public.push_subscriptions enable row level security;
revoke all on public.push_subscriptions from anon, authenticated;

-- เปิด/ปิดแจ้งเตือนของเครื่องนี้ (เครื่องเดียวกันเปลี่ยนคนใช้ได้ → เป็นของคนล่าสุด)
create or replace function public.push_subscribe(p_endpoint text, p_p256dh text, p_auth text)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.is_school_user() then raise exception 'not allowed'; end if;
  if (select count(*) from public.push_subscriptions where user_id = auth.uid()) >= 10
     and not exists (select 1 from public.push_subscriptions where endpoint = p_endpoint) then
    raise exception 'too many devices';
  end if;
  insert into public.push_subscriptions (endpoint, user_id, p256dh, auth)
  values (p_endpoint, auth.uid(), p_p256dh, p_auth)
  on conflict (endpoint) do update set user_id = excluded.user_id, p256dh = excluded.p256dh, auth = excluded.auth, created_at = now();
end $$;

create or replace function public.push_unsubscribe(p_endpoint text)
returns void language sql security definer set search_path = public as $$
  delete from public.push_subscriptions where endpoint = p_endpoint and user_id = auth.uid()
$$;

-- ใช้โดยเซิร์ฟเวอร์ของเว็บเท่านั้น (ต้องมีรหัสลับ)
create or replace function public.push_targets(p_message bigint, p_secret text)
returns table (endpoint text, p256dh text, auth text, room_id uuid, room_name text, author_name text, body text)
language plpgsql stable security definer set search_path = public as $$
begin
  if p_secret is null or p_secret is distinct from (select c.secret from private.push_config c where c.id = 1) then
    raise exception 'bad secret';
  end if;
  return query
    select s.endpoint, s.p256dh, s.auth, r.id, r.name, m.author_name, m.body
    from public.chat_messages m
    join public.chat_rooms r on r.id = m.room_id
    join public.chat_members cm on cm.room_id = m.room_id and cm.user_id <> m.user_id
    join public.push_subscriptions s on s.user_id = cm.user_id
    where m.id = p_message and not m.hidden and m.created_at > now() - interval '5 minutes';
end $$;

create or replace function public.push_drop(p_endpoint text, p_secret text)
returns void language plpgsql security definer set search_path = public as $$
begin
  if p_secret is distinct from (select c.secret from private.push_config c where c.id = 1) then
    raise exception 'bad secret';
  end if;
  delete from public.push_subscriptions where endpoint = p_endpoint;
end $$;

revoke all on function public.push_subscribe(text, text, text) from public, anon;
revoke all on function public.push_unsubscribe(text) from public, anon;
revoke all on function public.push_targets(bigint, text) from public;
revoke all on function public.push_drop(text, text) from public;
grant execute on function public.push_subscribe(text, text, text) to authenticated;
grant execute on function public.push_unsubscribe(text) to authenticated;
grant execute on function public.push_targets(bigint, text) to anon, authenticated;
grant execute on function public.push_drop(text, text) to anon, authenticated;

create or replace function public.chat_message_push()
returns trigger language plpgsql security definer set search_path = public as $$
declare c record;
begin
  -- ห้องที่ไม่มีสมาชิกคนอื่น (เช่นห้องโรงเรียน) ไม่ต้องเรียก
  if not exists (select 1 from public.chat_members where room_id = new.room_id and user_id <> new.user_id) then
    return new;
  end if;
  select url, secret into c from private.push_config where id = 1;
  if c is null then return new; end if;
  begin
    perform net.http_post(
      url := c.url,
      body := jsonb_build_object('message', new.id),
      headers := jsonb_build_object('content-type', 'application/json', 'x-push-secret', c.secret));
  exception when others then null; -- แจ้งเตือนพังต้องไม่ทำให้ส่งข้อความไม่ได้
  end;
  return new;
end $$;
drop trigger if exists chat_message_push on public.chat_messages;
create trigger chat_message_push after insert on public.chat_messages
  for each row execute function public.chat_message_push();

-- =====================================================================
-- รูป / ข้อความเสียง / อ่านแล้ว
-- ไฟล์อยู่ใน Storage bucket "chat" (ไม่สาธารณะ) ที่ <room_id>/<uuid>.<ext>
-- เห็นไฟล์ได้เฉพาะคนที่เห็นห้องนั้น
-- =====================================================================
alter table public.chat_messages add column if not exists kind text not null default 'text';
alter table public.chat_messages add column if not exists media text;
alter table public.chat_messages add column if not exists wave text;
alter table public.chat_messages add column if not exists duration smallint;
alter table public.chat_messages drop constraint if exists chat_messages_body_check;
alter table public.chat_messages drop constraint if exists chat_messages_shape;
alter table public.chat_messages add constraint chat_messages_shape check (
  char_length(body) <= 500 and (
    (kind = 'text' and media is null and wave is null and duration is null and char_length(btrim(body)) >= 1)
    or (kind = 'image' and media ~ '^[0-9a-f-]{36}/[0-9a-f-]{36}\.(jpg|webp|png)$'
        and split_part(media, '/', 1) = room_id::text and wave is null and duration is null)
    or (kind = 'voice' and media ~ '^[0-9a-f-]{36}/[0-9a-f-]{36}\.(webm|m4a|mp4|ogg)$'
        and split_part(media, '/', 1) = room_id::text and duration between 1 and 60
        and (wave is null or wave ~ '^[0-9a-z]{1,64}$'))
  ));
grant insert (room_id, body, kind, media, wave, duration) on public.chat_messages to authenticated;

-- ไฟล์ที่ชื่อถูกแบบ และอยู่ในห้องที่เราเห็น
create or replace function public.chat_media_room(object_name text)
returns uuid language sql immutable as $$
  select case when object_name ~ '^[0-9a-f-]{36}/[0-9a-f-]{36}\.(jpg|webp|png|webm|m4a|mp4|ogg)$'
    then split_part(object_name, '/', 1)::uuid end
$$;
create or replace function public.can_see_media(object_name text)
returns boolean language sql stable security definer set search_path = public as $$
  select coalesce(public.can_see_room(public.chat_media_room(object_name)), false)
$$;

-- Storage (มีเฉพาะบน Supabase จริง)
do $outer$ begin
  if to_regclass('storage.objects') is null then return; end if;
  insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
  values ('chat', 'chat', false, 5242880,
          array['image/jpeg', 'image/webp', 'image/png', 'audio/webm', 'audio/mp4', 'audio/ogg', 'audio/mpeg', 'video/mp4'])
  on conflict (id) do update set public = false, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

  -- กันอัปโหลดรัว: ไม่เกิน 10 ไฟล์ต่อนาทีต่อคน
  execute $f$
    create or replace function public.my_recent_uploads()
    returns integer language sql stable security definer set search_path = public, storage as $$
      select count(*)::int from storage.objects
      where bucket_id = 'chat' and owner = auth.uid() and created_at > now() - interval '1 minute'
    $$ $f$;

  execute 'drop policy if exists chat_media_read on storage.objects';
  execute $p$ create policy chat_media_read on storage.objects for select to authenticated
    using (bucket_id = 'chat' and public.can_see_media(name)) $p$;
  execute 'drop policy if exists chat_media_upload on storage.objects';
  execute $p$ create policy chat_media_upload on storage.objects for insert to authenticated
    with check (bucket_id = 'chat' and public.can_see_media(name) and public.my_recent_uploads() < 10) $p$;
end $outer$;

-- อ่านถึงข้อความไหนแล้ว (ต่อห้อง ต่อคน)
create table if not exists public.chat_reads (
  room_id    uuid not null references public.chat_rooms (id) on delete cascade,
  user_id    uuid not null references auth.users (id) on delete cascade,
  last_id    bigint not null default 0,
  updated_at timestamptz not null default now(),
  primary key (room_id, user_id)
);
alter table public.chat_reads enable row level security;
drop policy if exists reads_select on public.chat_reads;
create policy reads_select on public.chat_reads for select to authenticated using (public.can_see_room(room_id));
revoke all on public.chat_reads from anon, authenticated;
grant select on public.chat_reads to authenticated;

create or replace function public.mark_read(p_room uuid, p_last bigint)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.can_see_room(p_room) then raise exception 'not allowed'; end if;
  -- อ่านได้ไม่เกินข้อความล่าสุดที่มีจริงในห้อง
  p_last := least(p_last, coalesce((select max(id) from public.chat_messages where room_id = p_room), 0));
  insert into public.chat_reads (room_id, user_id, last_id) values (p_room, auth.uid(), p_last)
  on conflict (room_id, user_id) do update set last_id = greatest(public.chat_reads.last_id, excluded.last_id), updated_at = now()
  where excluded.last_id > public.chat_reads.last_id;
end $$;
revoke all on function public.mark_read(uuid, bigint) from public, anon;
grant execute on function public.mark_read(uuid, bigint) to authenticated;

do $$ begin
  alter publication supabase_realtime add table public.chat_reads;
exception when duplicate_object then null; end $$;

-- แจ้งเตือน: รูป/เสียงขึ้นข้อความสั้น ๆ แทน
create or replace function public.push_targets(p_message bigint, p_secret text)
returns table (endpoint text, p256dh text, auth text, room_id uuid, room_name text, author_name text, body text)
language plpgsql stable security definer set search_path = public as $$
begin
  if p_secret is null or p_secret is distinct from (select c.secret from private.push_config c where c.id = 1) then
    raise exception 'bad secret';
  end if;
  return query
    select s.endpoint, s.p256dh, s.auth, r.id, r.name, m.author_name,
           case m.kind when 'image' then 'ส่งรูป' when 'voice' then 'ส่งข้อความเสียง' else m.body end
    from public.chat_messages m
    join public.chat_rooms r on r.id = m.room_id
    join public.chat_members cm on cm.room_id = m.room_id and cm.user_id <> m.user_id
    join public.push_subscriptions s on s.user_id = cm.user_id
    where m.id = p_message and not m.hidden and m.created_at > now() - interval '5 minutes';
end $$;
