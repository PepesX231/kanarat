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
