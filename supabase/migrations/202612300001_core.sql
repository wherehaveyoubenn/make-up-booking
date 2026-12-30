create extension if not exists pgcrypto with schema extensions;
create table public.profiles(
 id uuid primary key references auth.users, display_name text not null check(length(display_name) between 1 and 30),
 role text not null check(role in ('lead','artist','customer')),is_active boolean not null default true);
create unique index one_lead on profiles(role) where role='lead';
create function public.limit_staff() returns trigger language plpgsql set search_path='' as $$
begin
 perform pg_advisory_xact_lock(765401);
 if (select count(*) from public.profiles)>=5 then raise exception 'Tối đa 5 tài khoản';end if;
 return new;
end $$;
create trigger cap before insert on profiles for each row execute function limit_staff();
create table public.bookings(
 id uuid primary key default gen_random_uuid(),source_id int unique,booking_date date not null,
 start_time time,end_time time,quantity int not null check(quantity between 0 and 100),
 customer_name text check(length(customer_name)<=80),phone_masked text check(phone_masked ~ '^\*{6}[0-9]{4}$'),
 status text not null check(status in ('pending','confirmed','completed','cancelled')),
 assigned_to uuid not null references profiles,created_by uuid not null references profiles,
 customer_request text not null default '' check(length(customer_request)<=1500 and customer_request !~ '([0-9][[:space:].()+-]*){8}'),
 notes text not null default '' check(length(notes)<=2000),entry_type text not null default 'booking' check(entry_type in ('booking','off','break')),
 full_day boolean not null default false,
 check(entry_type='off' or (start_time is not null and end_time is not null and start_time<end_time)),
 check((coalesce(customer_name,'')||' '||notes) !~ '([0-9][[:space:].()+-]*){8}'));
create index schedule on bookings(booking_date,assigned_to);
create table public.booking_contacts(booking_id uuid primary key references bookings,phone_encrypted bytea not null);
create table public.contact_reads(id bigint generated always as identity primary key,booking_id uuid references bookings,viewer uuid references profiles,read_at timestamptz default now());
create table public.push_subscriptions(endpoint text primary key,user_id uuid not null references profiles,keys jsonb not null);
alter table profiles enable row level security;
alter table bookings enable row level security;
alter table booking_contacts enable row level security;
alter table contact_reads enable row level security;
alter table push_subscriptions enable row level security;
revoke all on profiles,bookings,booking_contacts,contact_reads,push_subscriptions from public,anon,authenticated;
grant select on profiles,bookings to authenticated;
grant all on profiles,bookings,booking_contacts,contact_reads,push_subscriptions to service_role;
create function public.my_role() returns text stable security definer language sql set search_path='' as $$
 select role from public.profiles where id=auth.uid() and is_active and role in ('lead','artist')
$$;
create policy staff on profiles for select to authenticated using (public.my_role() is not null and role in ('lead','artist'));
create policy staff on bookings for select to authenticated using (public.my_role() is not null);
create function public.monthly(m date,worker uuid default null) returns jsonb language sql stable set search_path='' as $$
 select jsonb_build_object('total',count(*),'guests',coalesce(sum(quantity),0)) from public.bookings
 where booking_date>=m and booking_date<m+interval '1 month' and entry_type='booking' and status='completed' and (worker is null or assigned_to=worker)
$$;
create function public.toggle_artist(uid uuid) returns void security definer language plpgsql set search_path='' as $$
begin
 if public.my_role() is distinct from 'lead' then raise exception 'Không có quyền';end if;
 update public.profiles set is_active=not is_active where id=uid and role='artist';
 delete from public.push_subscriptions where user_id=uid;
end $$;
create function public.register_device(ep text,k jsonb) returns void security definer language plpgsql set search_path='' as $$
begin
 if public.my_role() is null or ep !~ '^https://([a-z0-9-]+\.)*push\.apple\.com/' or not(k ?& array['auth','p256dh']) then raise exception 'Chỉ hỗ trợ Web Push Apple';end if;
 insert into public.push_subscriptions values(ep,auth.uid(),k) on conflict(endpoint) do update set user_id=auth.uid(),keys=k;
end $$;
create function public.unregister_device(ep text) returns void security definer language sql set search_path='' as $$
 delete from public.push_subscriptions where endpoint=ep and user_id=auth.uid()
$$;
create function public.reveal(bid uuid) returns text security definer language plpgsql set search_path='' as $$
declare phone text;
begin
 if public.my_role() is distinct from 'lead' then raise exception 'Không có quyền';end if;
 select extensions.pgp_sym_decrypt(phone_encrypted,(select decrypted_secret from vault.decrypted_secrets where name='contact_key')) into strict phone from public.booking_contacts where booking_id=bid;
 insert into public.contact_reads(booking_id,viewer) values(bid,auth.uid());
 return phone;
end $$;
create function public.save_booking(p jsonb) returns void security definer language plpgsql set search_path='' as $$
declare
 who text:=public.my_role(); b public.bookings; bid uuid:=(p->>'id')::uuid; phone text:=nullif(p->>'phone',''); oldnotes text; oldstatus text;
begin
 if who is null then raise exception 'Không có quyền';end if;
 perform pg_advisory_xact_lock(765402);
 if bid is not null then
  select * into strict b from public.bookings where id=bid and entry_type='booking' for update;
  oldnotes:=b.notes;oldstatus:=b.status;
 else
  b.id:=gen_random_uuid();b.created_by:=auth.uid();b.entry_type:='booking';b.full_day:=false;
 end if;
 b.customer_request:=coalesce(p->>'customer_request',b.customer_request,'');
 b.status:=coalesce(p->>'status',b.status);b.notes:=coalesce(p->>'notes',b.notes,'');
 if who='artist' then
  if bid is null or b.assigned_to<>auth.uid() or oldstatus='cancelled' or (p-'id'-'status'-'notes')<>'{}'::jsonb
   or left(b.notes,length(oldnotes))<>oldnotes or not(b.status=oldstatus or (oldstatus='pending' and b.status='confirmed') or (oldstatus='confirmed' and b.status='completed'))
  then raise exception 'Không có quyền thay đổi ca này';end if;
 else
  if p?'booking_date' then
   b.booking_date:=(p->>'booking_date')::date;b.start_time:=(p->>'start_time')::time;b.end_time:=(p->>'end_time')::time;
   b.customer_name:=p->>'customer_name';b.assigned_to:=(p->>'assigned_to')::uuid;b.quantity:=(p->>'quantity')::int;
   if b.booking_date+b.start_time <= clock_timestamp() at time zone 'Asia/Ho_Chi_Minh' then raise exception 'Chọn ngày và giờ trong tương lai';end if;
   if b.quantity<1 or not exists(select from public.profiles where id=b.assigned_to and is_active and role in ('lead','artist')) then raise exception 'Kiểm tra thợ và số khách';end if;
  end if;
  if phone is not null then
   if phone !~ '^[0-9]{9,15}$' then raise exception 'SĐT không hợp lệ';end if;
   b.phone_masked:='******'||right(phone,4);
  end if;
 end if;
 if b.status<>'cancelled' and exists(select from public.bookings x where x.id<>b.id and x.assigned_to=b.assigned_to and x.booking_date=b.booking_date and x.status<>'cancelled' and (x.entry_type='off' or (x.start_time<b.end_time and x.end_time>b.start_time))) then raise exception 'Trùng lịch hoặc ngày nghỉ của thợ';end if;
 insert into public.bookings select b.* on conflict(id) do update set customer_request=b.customer_request,booking_date=b.booking_date,start_time=b.start_time,end_time=b.end_time,quantity=b.quantity,customer_name=b.customer_name,phone_masked=b.phone_masked,status=b.status,assigned_to=b.assigned_to,notes=b.notes;
 if phone is not null then
  insert into public.booking_contacts values(b.id,extensions.pgp_sym_encrypt(phone,(select decrypted_secret from vault.decrypted_secrets where name='contact_key'),'cipher-algo=aes256'))
  on conflict(booking_id) do update set phone_encrypted=excluded.phone_encrypted;
 end if;
end $$;
do $$ declare f regprocedure;begin
 for f in select oid::regprocedure from pg_proc where pronamespace='public'::regnamespace and proname in ('limit_staff','my_role','save_booking','toggle_artist','monthly','reveal','register_device','unregister_device') loop
 execute format('revoke execute on function %s from public,anon',f);
 execute format('grant execute on function %s to authenticated',f);
 end loop;
end $$;
