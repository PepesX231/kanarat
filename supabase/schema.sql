-- Kanarat Hub: ฐานข้อมูล + กฎสิทธิ์ (Row Level Security)
-- วิธีใช้: Supabase Dashboard > SQL Editor > วางทั้งไฟล์ > Run
-- รันซ้ำได้ (ปลอดภัย)

-- ---------------------------------------------------------------
-- ตัวช่วย: เป็นบัญชีโรงเรียนไหม / อยู่ห้องไหน
-- ---------------------------------------------------------------
create or replace function public.is_school_user()
returns boolean
language sql stable
as $$
  select coalesce(lower(auth.jwt() ->> 'email') like '%@kanarat.ac.th', false)
$$;

-- ---------------------------------------------------------------
-- ตาราง
-- ---------------------------------------------------------------
create table if not exists public.profiles (
  id           uuid primary key references auth.users (id) on delete cascade,
  email        text not null,
  display_name text not null check (char_length(display_name) between 1 and 80),
  classroom    text check (classroom ~ '^[1-6]/([1-9]|1[0-9]|20)$'),
  created_at   timestamptz not null default now()
);

create or replace function public.my_classroom()
returns text
language sql stable security definer set search_path = public
as $$
  select classroom from public.profiles where id = auth.uid()
$$;

create table if not exists public.tasks (
  id          uuid primary key default gen_random_uuid(),
  classroom   text not null check (classroom ~ '^[1-6]/([1-9]|1[0-9]|20)$'),
  kind        text not null check (kind in ('homework', 'exam', 'event')),
  subject     text not null check (char_length(subject) between 1 and 60),
  title       text not null check (char_length(title) between 1 and 140),
  details     text check (char_length(details) <= 600),
  due_date    date not null,
  created_by  uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  created_at  timestamptz not null default now()
);
create index if not exists tasks_class_due on public.tasks (classroom, due_date);

create table if not exists public.task_confirms (
  task_id    uuid not null references public.tasks (id) on delete cascade,
  user_id    uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (task_id, user_id)
);

create table if not exists public.task_done (
  task_id    uuid not null references public.tasks (id) on delete cascade,
  user_id    uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (task_id, user_id)
);

create table if not exists public.ferry_reports (
  id          uuid primary key default gen_random_uuid(),
  status      text not null check (status in ('normal', 'queue', 'stopped', 'flood')),
  note        text check (char_length(note) <= 120),
  created_by  uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  created_at  timestamptz not null default now()
);
create index if not exists ferry_recent on public.ferry_reports (created_at desc);

-- ---------------------------------------------------------------
-- กันสแปม: นับจากฐานข้อมูล ไม่เชื่อฝั่งเบราว์เซอร์
-- ---------------------------------------------------------------
create or replace function public.recent_count(tbl text, window_interval interval)
returns integer
language plpgsql stable security definer set search_path = public
as $$
declare n integer;
begin
  if tbl = 'tasks' then
    select count(*) into n from public.tasks where created_by = auth.uid() and created_at > now() - window_interval;
  elsif tbl = 'ferry_reports' then
    select count(*) into n from public.ferry_reports where created_by = auth.uid() and created_at > now() - window_interval;
  else
    raise exception 'unknown table';
  end if;
  return n;
end;
$$;

-- ---------------------------------------------------------------
-- เปิด RLS: ไม่มี policy = ห้ามทุกอย่าง
-- ---------------------------------------------------------------
alter table public.profiles      enable row level security;
alter table public.tasks         enable row level security;
alter table public.task_confirms enable row level security;
alter table public.task_done     enable row level security;
alter table public.ferry_reports enable row level security;

-- profiles: เห็นชื่อเพื่อนร่วมโรงเรียน แก้ได้แค่ของตัวเอง
drop policy if exists profiles_select on public.profiles;
create policy profiles_select on public.profiles for select to authenticated
  using (public.is_school_user());

drop policy if exists profiles_insert on public.profiles;
create policy profiles_insert on public.profiles for insert to authenticated
  with check (id = auth.uid() and public.is_school_user()
              and lower(email) = lower(auth.jwt() ->> 'email'));

drop policy if exists profiles_update on public.profiles;
create policy profiles_update on public.profiles for update to authenticated
  using (id = auth.uid() and public.is_school_user())
  with check (id = auth.uid() and lower(email) = lower(auth.jwt() ->> 'email'));

-- tasks: เห็น/เพิ่มได้เฉพาะห้องตัวเอง, ลบได้เฉพาะที่ตัวเองเพิ่ม, เพิ่มได้ไม่เกิน 30 รายการต่อวัน
drop policy if exists tasks_select on public.tasks;
create policy tasks_select on public.tasks for select to authenticated
  using (public.is_school_user() and classroom = public.my_classroom());

drop policy if exists tasks_insert on public.tasks;
create policy tasks_insert on public.tasks for insert to authenticated
  with check (public.is_school_user()
              and created_by = auth.uid()
              and classroom = public.my_classroom()
              and due_date between current_date - 1 and current_date + 180
              and public.recent_count('tasks', interval '1 day') < 30);

drop policy if exists tasks_delete on public.tasks;
create policy tasks_delete on public.tasks for delete to authenticated
  using (created_by = auth.uid());

-- task_confirms: เพื่อนร่วมห้องเห็นว่าใครยืนยัน, กดได้แค่ในนามตัวเอง
drop policy if exists confirms_select on public.task_confirms;
create policy confirms_select on public.task_confirms for select to authenticated
  using (public.is_school_user()
         and exists (select 1 from public.tasks t where t.id = task_id and t.classroom = public.my_classroom()));

drop policy if exists confirms_insert on public.task_confirms;
create policy confirms_insert on public.task_confirms for insert to authenticated
  with check (user_id = auth.uid() and public.is_school_user()
              and exists (select 1 from public.tasks t where t.id = task_id and t.classroom = public.my_classroom()));

drop policy if exists confirms_delete on public.task_confirms;
create policy confirms_delete on public.task_confirms for delete to authenticated
  using (user_id = auth.uid());

-- task_done: "ทำแล้ว" เป็นเรื่องส่วนตัว เห็นแค่ของตัวเอง
drop policy if exists done_select on public.task_done;
create policy done_select on public.task_done for select to authenticated
  using (user_id = auth.uid());

drop policy if exists done_insert on public.task_done;
create policy done_insert on public.task_done for insert to authenticated
  with check (user_id = auth.uid() and public.is_school_user()
              and exists (select 1 from public.tasks t where t.id = task_id and t.classroom = public.my_classroom()));

drop policy if exists done_delete on public.task_done;
create policy done_delete on public.task_done for delete to authenticated
  using (user_id = auth.uid());

-- ferry_reports: ทุกคนในโรงเรียนเห็น (ไม่เปิดเผยว่าใครแจ้ง ผ่านหน้าเว็บ), แจ้งได้ 1 ครั้งต่อ 5 นาที
drop policy if exists ferry_select on public.ferry_reports;
create policy ferry_select on public.ferry_reports for select to authenticated
  using (public.is_school_user());

drop policy if exists ferry_insert on public.ferry_reports;
create policy ferry_insert on public.ferry_reports for insert to authenticated
  with check (public.is_school_user()
              and created_by = auth.uid()
              and public.recent_count('ferry_reports', interval '5 minutes') = 0);

-- ซ่อนคอลัมน์ created_by ของรายงานเรือ: เพื่อนเห็นสถานะ แต่ไม่รู้ว่าใครแจ้ง
revoke select on public.ferry_reports from authenticated;
grant select (id, status, note, created_at) on public.ferry_reports to authenticated;
revoke insert on public.ferry_reports from authenticated;
grant insert (status, note) on public.ferry_reports to authenticated;

-- คนที่ไม่ได้ล็อกอิน (anon) ไม่มีสิทธิ์อะไรเลย
revoke all on public.profiles, public.tasks, public.task_confirms, public.task_done, public.ferry_reports from anon;
